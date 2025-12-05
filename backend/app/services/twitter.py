import httpx
from typing import Optional, List, Dict, Any
from datetime import datetime

from app.models.social_account import SocialAccount, Platform
from app.models.post import Media, MediaType, PlatformPostResult, PlatformTarget
from app.services.oauth import TwitterOAuth


class TwitterPublisher:
    """Publisher service for Twitter/X via API v2"""
    
    API_URL = "https://api.twitter.com/2"
    UPLOAD_URL = "https://upload.twitter.com/1.1"
    
    def __init__(self, account: SocialAccount):
        if account.platform != Platform.TWITTER:
            raise ValueError("Account must be a Twitter account")
        self.account = account
        self.access_token = account.access_token
        self.refresh_token = account.refresh_token
    
    async def _ensure_valid_token(self) -> str:
        """Refresh token if expired"""
        if self.account.token_expires_at and datetime.utcnow() >= self.account.token_expires_at:
            if self.refresh_token:
                token_data = await TwitterOAuth.refresh_access_token(self.refresh_token)
                self.access_token = token_data["access_token"]
                self.refresh_token = token_data.get("refresh_token", self.refresh_token)
                
                # Update in database
                self.account.access_token = self.access_token
                self.account.refresh_token = self.refresh_token
                from datetime import timedelta
                self.account.token_expires_at = datetime.utcnow() + timedelta(
                    seconds=token_data.get("expires_in", 7200)
                )
                await self.account.save()
        
        return self.access_token
    
    async def publish(
        self,
        content: str,
        media: List[Media] = [],
        hashtags: List[str] = []
    ) -> PlatformPostResult:
        """
        Publish a tweet to Twitter/X.
        Supports text, images, and videos.
        Twitter character limit: 280 for regular, 25000 for Twitter Blue
        """
        try:
            token = await self._ensure_valid_token()
            
            # Add hashtags to content
            tweet_text = content
            if hashtags:
                hashtag_text = " ".join(f"#{tag}" for tag in hashtags)
                # Check if adding hashtags would exceed limit
                if len(tweet_text) + len(hashtag_text) + 2 <= 280:
                    tweet_text += "\n\n" + hashtag_text
            
            # Truncate if too long
            if len(tweet_text) > 280:
                tweet_text = tweet_text[:277] + "..."
            
            async with httpx.AsyncClient() as client:
                # Upload media if present
                media_ids = []
                if media:
                    for item in media[:4]:  # Twitter allows max 4 images or 1 video
                        media_id = await self._upload_media(client, token, item)
                        if media_id:
                            media_ids.append(media_id)
                        if item.type == MediaType.VIDEO:
                            break  # Only one video allowed
                
                # Create tweet
                tweet_data = {"text": tweet_text}
                if media_ids:
                    tweet_data["media"] = {"media_ids": media_ids}
                
                response = await client.post(
                    f"{self.API_URL}/tweets",
                    json=tweet_data,
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json"
                    }
                )
                response.raise_for_status()
                data = response.json()
                
                tweet_id = data["data"]["id"]
                
                return PlatformPostResult(
                    platform=PlatformTarget.TWITTER,
                    success=True,
                    post_id=tweet_id,
                    post_url=f"https://twitter.com/i/web/status/{tweet_id}",
                    published_at=datetime.utcnow()
                )
                
        except Exception as e:
            return PlatformPostResult(
                platform=PlatformTarget.TWITTER,
                success=False,
                error_message=str(e)
            )
    
    async def _upload_media(
        self,
        client: httpx.AsyncClient,
        token: str,
        media_item: Media
    ) -> Optional[str]:
        """
        Upload media to Twitter.
        Note: This uses v1.1 upload API as v2 doesn't have media upload yet.
        For production, you'll need OAuth 1.0a credentials for media upload.
        """
        try:
            # Download media from URL
            media_response = await client.get(media_item.url)
            media_response.raise_for_status()
            media_data = media_response.content
            
            # Determine media type
            if media_item.type == MediaType.VIDEO:
                media_type = "video/mp4"
                media_category = "tweet_video"
            else:
                media_type = "image/jpeg"
                media_category = "tweet_image"
            
            # For simplicity, using chunked upload for all media
            # INIT
            init_response = await client.post(
                f"{self.UPLOAD_URL}/media/upload.json",
                data={
                    "command": "INIT",
                    "total_bytes": len(media_data),
                    "media_type": media_type,
                    "media_category": media_category
                },
                headers={"Authorization": f"Bearer {token}"}
            )
            
            if init_response.status_code != 200:
                # Fallback: try simple upload for images
                if media_item.type != MediaType.VIDEO:
                    import base64
                    simple_response = await client.post(
                        f"{self.UPLOAD_URL}/media/upload.json",
                        data={
                            "media_data": base64.b64encode(media_data).decode()
                        },
                        headers={"Authorization": f"Bearer {token}"}
                    )
                    if simple_response.status_code == 200:
                        return simple_response.json().get("media_id_string")
                return None
            
            media_id = init_response.json()["media_id_string"]
            
            # APPEND (chunked)
            chunk_size = 5 * 1024 * 1024  # 5MB chunks
            for i, chunk_start in enumerate(range(0, len(media_data), chunk_size)):
                chunk = media_data[chunk_start:chunk_start + chunk_size]
                
                append_response = await client.post(
                    f"{self.UPLOAD_URL}/media/upload.json",
                    data={
                        "command": "APPEND",
                        "media_id": media_id,
                        "segment_index": i
                    },
                    files={"media": chunk},
                    headers={"Authorization": f"Bearer {token}"}
                )
            
            # FINALIZE
            finalize_response = await client.post(
                f"{self.UPLOAD_URL}/media/upload.json",
                data={
                    "command": "FINALIZE",
                    "media_id": media_id
                },
                headers={"Authorization": f"Bearer {token}"}
            )
            finalize_response.raise_for_status()
            
            # Check processing status for video
            if media_item.type == MediaType.VIDEO:
                await self._wait_for_processing(client, token, media_id)
            
            return media_id
            
        except Exception as e:
            print(f"Media upload failed: {e}")
            return None
    
    async def _wait_for_processing(
        self,
        client: httpx.AsyncClient,
        token: str,
        media_id: str,
        max_attempts: int = 30
    ):
        """Wait for video processing to complete"""
        import asyncio
        
        for _ in range(max_attempts):
            status_response = await client.get(
                f"{self.UPLOAD_URL}/media/upload.json",
                params={
                    "command": "STATUS",
                    "media_id": media_id
                },
                headers={"Authorization": f"Bearer {token}"}
            )
            
            if status_response.status_code == 200:
                status = status_response.json()
                processing_info = status.get("processing_info", {})
                state = processing_info.get("state")
                
                if state == "succeeded":
                    return
                elif state == "failed":
                    raise Exception("Video processing failed")
                
                # Wait before checking again
                check_after = processing_info.get("check_after_secs", 5)
                await asyncio.sleep(check_after)
            else:
                break
    
    async def get_tweet_metrics(self, tweet_id: str) -> Dict[str, Any]:
        """Get metrics for a specific tweet"""
        token = await self._ensure_valid_token()
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.API_URL}/tweets/{tweet_id}",
                params={
                    "tweet.fields": "public_metrics,created_at"
                },
                headers={"Authorization": f"Bearer {token}"}
            )
            response.raise_for_status()
            return response.json()
    
    async def get_user_metrics(self) -> Dict[str, Any]:
        """Get metrics for the authenticated user"""
        token = await self._ensure_valid_token()
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.API_URL}/users/me",
                params={
                    "user.fields": "public_metrics,created_at"
                },
                headers={"Authorization": f"Bearer {token}"}
            )
            response.raise_for_status()
            return response.json()


