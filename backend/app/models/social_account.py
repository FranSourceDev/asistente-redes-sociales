from beanie import Document, Indexed, Link
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from enum import Enum


class Platform(str, Enum):
    INSTAGRAM = "instagram"
    FACEBOOK = "facebook"
    TWITTER = "twitter"


class SocialAccount(Document):
    user_id: Indexed(str)
    platform: Platform
    platform_user_id: str
    username: str
    display_name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    access_token: str
    refresh_token: Optional[str] = None
    token_expires_at: Optional[datetime] = None
    page_id: Optional[str] = None  # For Facebook Pages
    page_access_token: Optional[str] = None  # For Facebook Pages
    is_active: bool = True
    connected_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Settings:
        name = "social_accounts"
        indexes = [
            [("user_id", 1), ("platform", 1)],
        ]


class SocialAccountCreate(BaseModel):
    platform: Platform
    platform_user_id: str
    username: str
    display_name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    access_token: str
    refresh_token: Optional[str] = None
    token_expires_at: Optional[datetime] = None
    page_id: Optional[str] = None
    page_access_token: Optional[str] = None


class SocialAccountResponse(BaseModel):
    id: str
    platform: Platform
    username: str
    display_name: Optional[str] = None
    profile_picture_url: Optional[str] = None
    is_active: bool
    connected_at: datetime
    page_id: Optional[str] = None
    
    class Config:
        from_attributes = True


class SocialAccountSummary(BaseModel):
    platform: Platform
    username: str
    profile_picture_url: Optional[str] = None
    is_connected: bool = True


