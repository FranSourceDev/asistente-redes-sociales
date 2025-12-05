import httpx
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
from urllib.parse import urlencode

from app.config import settings
from app.models.social_account import SocialAccount, Platform, SocialAccountCreate


class MetaOAuth:
    """OAuth handler for Meta (Facebook & Instagram)"""
    
    AUTH_URL = "https://www.facebook.com/v18.0/dialog/oauth"
    TOKEN_URL = "https://graph.facebook.com/v18.0/oauth/access_token"
    GRAPH_URL = "https://graph.facebook.com/v18.0"
    
    @classmethod
    def get_authorization_url(cls, state: str, scope: str = None) -> str:
        """Generate OAuth authorization URL"""
        if scope is None:
            scope = "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish"
        
        params = {
            "client_id": settings.META_APP_ID,
            "redirect_uri": settings.META_REDIRECT_URI,
            "state": state,
            "scope": scope,
            "response_type": "code"
        }
        return f"{cls.AUTH_URL}?{urlencode(params)}"
    
    @classmethod
    async def exchange_code(cls, code: str) -> Dict[str, Any]:
        """Exchange authorization code for access token"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                cls.TOKEN_URL,
                params={
                    "client_id": settings.META_APP_ID,
                    "client_secret": settings.META_APP_SECRET,
                    "redirect_uri": settings.META_REDIRECT_URI,
                    "code": code
                }
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def get_long_lived_token(cls, short_lived_token: str) -> Dict[str, Any]:
        """Exchange short-lived token for long-lived token"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                cls.TOKEN_URL,
                params={
                    "grant_type": "fb_exchange_token",
                    "client_id": settings.META_APP_ID,
                    "client_secret": settings.META_APP_SECRET,
                    "fb_exchange_token": short_lived_token
                }
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def get_user_info(cls, access_token: str) -> Dict[str, Any]:
        """Get user profile information"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{cls.GRAPH_URL}/me",
                params={
                    "fields": "id,name,picture",
                    "access_token": access_token
                }
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def get_pages(cls, access_token: str) -> Dict[str, Any]:
        """Get user's Facebook pages"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{cls.GRAPH_URL}/me/accounts",
                params={
                    "fields": "id,name,access_token,picture,instagram_business_account",
                    "access_token": access_token
                }
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def get_instagram_account(cls, page_id: str, access_token: str) -> Optional[Dict[str, Any]]:
        """Get Instagram business account connected to a Facebook page"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{cls.GRAPH_URL}/{page_id}",
                params={
                    "fields": "instagram_business_account{id,username,profile_picture_url,name}",
                    "access_token": access_token
                }
            )
            response.raise_for_status()
            data = response.json()
            return data.get("instagram_business_account")


class TwitterOAuth:
    """OAuth 2.0 handler for Twitter/X"""
    
    AUTH_URL = "https://twitter.com/i/oauth2/authorize"
    TOKEN_URL = "https://api.twitter.com/2/oauth2/token"
    API_URL = "https://api.twitter.com/2"
    
    @classmethod
    def get_authorization_url(cls, state: str, code_challenge: str) -> str:
        """Generate OAuth 2.0 authorization URL with PKCE"""
        params = {
            "response_type": "code",
            "client_id": settings.TWITTER_CLIENT_ID,
            "redirect_uri": settings.TWITTER_REDIRECT_URI,
            "scope": "tweet.read tweet.write users.read offline.access",
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256"
        }
        return f"{cls.AUTH_URL}?{urlencode(params)}"
    
    @classmethod
    async def exchange_code(cls, code: str, code_verifier: str) -> Dict[str, Any]:
        """Exchange authorization code for access token"""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                cls.TOKEN_URL,
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": settings.TWITTER_REDIRECT_URI,
                    "code_verifier": code_verifier
                },
                auth=(settings.TWITTER_CLIENT_ID, settings.TWITTER_CLIENT_SECRET),
                headers={"Content-Type": "application/x-www-form-urlencoded"}
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def refresh_access_token(cls, refresh_token: str) -> Dict[str, Any]:
        """Refresh the access token"""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                cls.TOKEN_URL,
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": refresh_token
                },
                auth=(settings.TWITTER_CLIENT_ID, settings.TWITTER_CLIENT_SECRET),
                headers={"Content-Type": "application/x-www-form-urlencoded"}
            )
            response.raise_for_status()
            return response.json()
    
    @classmethod
    async def get_user_info(cls, access_token: str) -> Dict[str, Any]:
        """Get authenticated user's profile"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{cls.API_URL}/users/me",
                params={"user.fields": "id,name,username,profile_image_url"},
                headers={"Authorization": f"Bearer {access_token}"}
            )
            response.raise_for_status()
            return response.json()


def generate_code_verifier() -> str:
    """Generate a code verifier for PKCE"""
    import secrets
    import base64
    return base64.urlsafe_b64encode(secrets.token_bytes(32)).decode('utf-8').rstrip('=')


def generate_code_challenge(verifier: str) -> str:
    """Generate a code challenge from the verifier"""
    import hashlib
    import base64
    digest = hashlib.sha256(verifier.encode()).digest()
    return base64.urlsafe_b64encode(digest).decode('utf-8').rstrip('=')


def generate_state() -> str:
    """Generate a random state parameter"""
    import secrets
    return secrets.token_urlsafe(32)


