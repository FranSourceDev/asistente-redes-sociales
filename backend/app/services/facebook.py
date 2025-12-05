import httpx
from typing import Optional, List, Dict, Any
from datetime import datetime

from app.models.social_account import SocialAccount, Platform
from app.models.post import Media, MediaType, PlatformPostResult, PlatformTarget


class FacebookPublisher:
    """Publisher service for Facebook Pages via Graph API"""
    
    GRAPH_URL = "https://graph.facebook.com/v18.0"
    
    def __init__(self, account: SocialAccount):
        if account.platform != Platform.FACEBOOK:
            raise ValueError("Account must be a Facebook account")
        self.account = account
        self.page_id = account.page_id
        self.access_token = account.page_access_token or account.access_token
    
    async def publish(
        self,
        content: str,
        media: List[Media],
        hashtags: List[str] = [],
        link: Optional[str] = None
    ) -> PlatformPostResult:
        """
        Publish a post to Facebook Page.
        Can be text-only, with images, with video, or with link.
        """
        try:
            # Add hashtags to content
            message = content
            if hashtags:
                message += "\n\n" + " ".join(f"#{tag}" for tag in hashtags)
            
            async with httpx.AsyncClient() as client:
                if not media and not link:
                    # Text-only post
                    result = await self._publish_text(client, message)
                elif link and not media:
                    # Link post
                    result = await self._publish_link(client, message, link)
                elif len(media) == 1 and media[0].type == MediaType.VIDEO:
                    # Single video post
                    result = await self._publish_video(client, media[0], message)
                elif media:
                    # Photo post (single or multiple)
                    result = await self._publish_photos(client, media, message)
                else:
                    result = await self._publish_text(client, message)
                
                return result
                
        except Exception as e:
            return PlatformPostResult(
                platform=PlatformTarget.FACEBOOK,
                success=False,
                error_message=str(e)
            )
    
    async def _publish_text(
        self,
        client: httpx.AsyncClient,
        message: str
    ) -> PlatformPostResult:
        """Publish a text-only post"""
        response = await client.post(
            f"{self.GRAPH_URL}/{self.page_id}/feed",
            data={
                "message": message,
                "access_token": self.access_token
            }
        )
        response.raise_for_status()
        data = response.json()
        
        post_url = f"https://facebook.com/{data['id']}"
        
        return PlatformPostResult(
            platform=PlatformTarget.FACEBOOK,
            success=True,
            post_id=data["id"],
            post_url=post_url,
            published_at=datetime.utcnow()
        )
    
    async def _publish_link(
        self,
        client: httpx.AsyncClient,
        message: str,
        link: str
    ) -> PlatformPostResult:
        """Publish a link post"""
        response = await client.post(
            f"{self.GRAPH_URL}/{self.page_id}/feed",
            data={
                "message": message,
                "link": link,
                "access_token": self.access_token
            }
        )
        response.raise_for_status()
        data = response.json()
        
        return PlatformPostResult(
            platform=PlatformTarget.FACEBOOK,
            success=True,
            post_id=data["id"],
            post_url=f"https://facebook.com/{data['id']}",
            published_at=datetime.utcnow()
        )
    
    async def _publish_photos(
        self,
        client: httpx.AsyncClient,
        media_items: List[Media],
        message: str
    ) -> PlatformPostResult:
        """Publish a post with one or more photos"""
        
        if len(media_items) == 1:
            # Single photo
            response = await client.post(
                f"{self.GRAPH_URL}/{self.page_id}/photos",
                data={
                    "url": media_items[0].url,
                    "caption": message,
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            data = response.json()
            
            return PlatformPostResult(
                platform=PlatformTarget.FACEBOOK,
                success=True,
                post_id=data["id"],
                post_url=f"https://facebook.com/{data.get('post_id', data['id'])}",
                published_at=datetime.utcnow()
            )
        
        # Multiple photos - upload unpublished first, then create multi-photo post
        photo_ids = []
        for item in media_items:
            if item.type in [MediaType.IMAGE, MediaType.CAROUSEL]:
                response = await client.post(
                    f"{self.GRAPH_URL}/{self.page_id}/photos",
                    data={
                        "url": item.url,
                        "published": "false",
                        "access_token": self.access_token
                    }
                )
                response.raise_for_status()
                photo_ids.append(response.json()["id"])
        
        # Create multi-photo post
        post_data = {
            "message": message,
            "access_token": self.access_token
        }
        for i, photo_id in enumerate(photo_ids):
            post_data[f"attached_media[{i}]"] = f'{{"media_fbid":"{photo_id}"}}'
        
        response = await client.post(
            f"{self.GRAPH_URL}/{self.page_id}/feed",
            data=post_data
        )
        response.raise_for_status()
        data = response.json()
        
        return PlatformPostResult(
            platform=PlatformTarget.FACEBOOK,
            success=True,
            post_id=data["id"],
            post_url=f"https://facebook.com/{data['id']}",
            published_at=datetime.utcnow()
        )
    
    async def _publish_video(
        self,
        client: httpx.AsyncClient,
        video: Media,
        message: str
    ) -> PlatformPostResult:
        """Publish a video post"""
        response = await client.post(
            f"{self.GRAPH_URL}/{self.page_id}/videos",
            data={
                "file_url": video.url,
                "description": message,
                "access_token": self.access_token
            }
        )
        response.raise_for_status()
        data = response.json()
        
        return PlatformPostResult(
            platform=PlatformTarget.FACEBOOK,
            success=True,
            post_id=data["id"],
            post_url=f"https://facebook.com/{data['id']}",
            published_at=datetime.utcnow()
        )
    
    async def get_page_insights(self, period: str = "day") -> Dict[str, Any]:
        """Get page-level insights"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.GRAPH_URL}/{self.page_id}/insights",
                params={
                    "metric": "page_impressions,page_engaged_users,page_fans,page_views_total",
                    "period": period,
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            return response.json()
    
    async def get_post_insights(self, post_id: str) -> Dict[str, Any]:
        """Get insights for a specific post"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.GRAPH_URL}/{post_id}/insights",
                params={
                    "metric": "post_impressions,post_engaged_users,post_reactions_by_type_total",
                    "access_token": self.access_token
                }
            )
            response.raise_for_status()
            return response.json()


