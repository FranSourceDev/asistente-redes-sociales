from beanie import Document, Indexed
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class PostStatus(str, Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    PUBLISHING = "publishing"
    PUBLISHED = "published"
    FAILED = "failed"


class PlatformTarget(str, Enum):
    INSTAGRAM = "instagram"
    FACEBOOK = "facebook"
    TWITTER = "twitter"


class MediaType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"
    CAROUSEL = "carousel"


class Media(BaseModel):
    url: str
    type: MediaType
    thumbnail_url: Optional[str] = None
    alt_text: Optional[str] = None


class PlatformPostResult(BaseModel):
    platform: PlatformTarget
    success: bool
    post_id: Optional[str] = None
    post_url: Optional[str] = None
    error_message: Optional[str] = None
    published_at: Optional[datetime] = None


class Post(Document):
    user_id: Indexed(str)
    content: str = Field(..., max_length=2200)  # Instagram limit
    media: List[Media] = []
    platforms: List[PlatformTarget] = []
    status: PostStatus = PostStatus.DRAFT
    scheduled_for: Optional[datetime] = None
    platform_results: List[PlatformPostResult] = []
    hashtags: List[str] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    published_at: Optional[datetime] = None
    
    class Settings:
        name = "posts"
        indexes = [
            [("user_id", 1), ("status", 1)],
            [("scheduled_for", 1), ("status", 1)],
        ]


class PostCreate(BaseModel):
    content: str = Field(..., max_length=2200)
    media: List[Media] = []
    platforms: List[PlatformTarget]
    scheduled_for: Optional[datetime] = None
    hashtags: List[str] = []


class PostUpdate(BaseModel):
    content: Optional[str] = Field(None, max_length=2200)
    media: Optional[List[Media]] = None
    platforms: Optional[List[PlatformTarget]] = None
    scheduled_for: Optional[datetime] = None
    hashtags: Optional[List[str]] = None


class PostResponse(BaseModel):
    id: str
    content: str
    media: List[Media]
    platforms: List[PlatformTarget]
    status: PostStatus
    scheduled_for: Optional[datetime] = None
    platform_results: List[PlatformPostResult]
    hashtags: List[str]
    created_at: datetime
    updated_at: datetime
    published_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class PostListResponse(BaseModel):
    posts: List[PostResponse]
    total: int
    page: int
    per_page: int


