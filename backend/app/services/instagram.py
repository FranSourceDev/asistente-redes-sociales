import httpx
from typing import Optional, List, Dict, Any
from datetime import datetime

from app.models.social_account import SocialAccount, Platform
from app.models.post import Media, MediaType, PlatformPostResult, PlatformTarget


class InstagramPublisher:
    """Publisher service for Instagram via Meta Graph API"""
    
    GRAPH_URL = "https://graph.facebook.com/v18.0"
    
    def __init__(self, account: SocialAccount):
        if account.platform != Platform.INSTAGRAM:
            raise ValueError("Account must be an Instagram account")
        self.account = account
        self.ig_user_id = account.platform_user_id
        self.access_token = account.access_token
    
    async def publish(
        self,
        content: str,
        media: List[Media],
        hashtags: List[str] = []
    ) -> PlatformPostResult:
        """
        Publish a post to Instagram.
        Instagram requires at least one image or video.
        """
        try:
            # Add hashtags to content
            caption = content
            if hashtags:
                caption += "\n\n" + " ".join(f"#{tag}" for tag in hashtags)
            
            if not media:
                return PlatformPostResult(
                    platform=PlatformTarget.INSTAGRAM,
                    success=False,
                    error_message="Instagram requires at least one image or video"
                )
            
            async with httpx.AsyncClient() as client:
                if len(media) == 1:
                    # Single image/video post
                    result = await self._publish_single(client, media[0], caption)
                else:
                    # Carousel post
                    result = await self._publish_carousel(client, media, caption)
                
                return result
                
        except Exception as e:
            return PlatformPostResult(
                platform=PlatformTarget.INSTAGRAM,
                success=False,
                error_message=str(e)
            )
    
    async def _publish_single(
        self,
        client: httpx.AsyncClient,
        media_item: Media,
        caption: str
    ) -> PlatformPostResult:
        """Publish a single image or video"""
        
        # Step 1: Create media container
        container_params = {
            "access_token": self.access_token,
            "caption": caption
        }
        
        if media_item.type == MediaType.VIDEO:
            container_params["media_type"] = "VIDEO"
            container_params["video_url"] = media_item.url
        else:
            container_params["image_url"] = media_item.url
        
        container_response = await client.post(
            f"{self.GRAPH_URL}/{self.ig_user_id}/media",
            data=container_params
        )
        container_response.raise_for_status()
        container_data = container_response.json()
        container_id = container_data["id"]
        
        # Step 2: Publish the container
        publish_response = await client.post(
            f"{self.GRAPH_URL}/{self.ig_user_id}/media_publish",
            data={
                "creation_id": container_id,
                "access_token": self.access_token
            }
        )
        publish_response.raise_for_status()
        publish_data = publish_response.json()
        
        # Get the post permalink
        permalink = await self._get_permalink(client, publish_data["id"])
        
        return PlatformPostResult(
            platform=PlatformTarget.INSTAGRAM,
            success=True,
            post_id=publish_data["id"],
            post_url=permalink,
            published_at=datetime.utcnow()
        )
    
    async def _publish_carousel(
        self,
        client: httpx.AsyncClient,
        media_items: List[Media],
        caption: str
    ) -> PlatformPostResult:
        """Publish a carousel post with multiple images/videos"""
        
        # Step 1: Create containers for each media item
        children_ids = []
        for item in media_items:
            container_params = {
                "access_token": self.access_token,
                "is_carousel_item": "true"
            }
            
            if item.type == MediaType.VIDEO:
                container_params["media_type"] = "VIDEO"
                container_params["video_url"] = item.url
            else:
                container_params["image_url"] = item.url
            
            response = await client.post(
                f"{self.GRAPH_URL}/{self.ig_user_id}/media",
                data=container_params
            )
            response.raise_for_status()
            children_ids.append(response.json()["id"])
        
        # Step 2: Create carousel container
        carousel_response = await client.post(
            f"{self.GRAPH_URL}/{self.ig_user_id}/media",
            data={
                "media_type": "CAROUSEL",
                "children": ",".join(children_ids),
                "caption": caption,
                "access_token": self.access_token
            }
        )
        carousel_response.raise_for_status()
        carousel_id = carousel_response.json()["id"]
        
        # Step 3: Publish the carousel
        publish_response = await client.post(
            f"{self.GRAPH_URL}/{self.ig_user_id}/media_publish",
            data={
                "creation_id": carousel_id,
                "access_token": self.access_token
            }
        )
        publish_response.raise_for_status()
        publish_data = publish_response.json()
        
        # Get permalink
        permalink = await self._get_permalink(client, publish_data["id"])
        
        return PlatformPostResult(
            platform=PlatformTarget.INSTAGRAM,
            success=True,
            post_id=publish_data["id"],
            post_url=permalink,
            published_at=datetime.utcnow()
        )
    
    async def _get_permalink(self, client: httpx.AsyncClient, media_id: str) -> Optional[str]:
        """Get the permalink for a published post"""
        try:
            response = await client.get(
                f"{self.GRAPH_URL}/{media_id}",
                params={
                    "fields": "permalink",
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            return response.json().get("permalink")
        except:
            return None
    
    async def get_insights(self, media_id: str) -> Dict[str, Any]:
        """Get insights for a specific post"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.GRAPH_URL}/{media_id}/insights",
                params={
                    "metric": "impressions,reach,engagement,saved",
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            return response.json()
    
    async def get_account_insights(self) -> Dict[str, Any]:
        """Get account-level insights"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.GRAPH_URL}/{self.ig_user_id}/insights",
                params={
                    "metric": "impressions,reach,profile_views,follower_count",
                    "period": "day",
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            return response.json()


