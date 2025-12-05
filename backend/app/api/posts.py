from fastapi import APIRouter, HTTPException, status, Depends, Query, UploadFile, File
from typing import List, Optional
from datetime import datetime
import os
import uuid

from app.models.user import User
from app.models.post import (
    Post, 
    PostCreate, 
    PostUpdate, 
    PostResponse, 
    PostListResponse,
    PostStatus,
    PlatformTarget,
    Media,
    MediaType
)
from app.models.social_account import SocialAccount, Platform
from app.services.auth import get_current_user
from app.services.instagram import InstagramPublisher
from app.services.facebook import FacebookPublisher
from app.services.twitter import TwitterPublisher
from app.config import settings

router = APIRouter()


def get_platform_from_target(target: PlatformTarget) -> Platform:
    """Convert PlatformTarget to Platform enum"""
    mapping = {
        PlatformTarget.INSTAGRAM: Platform.INSTAGRAM,
        PlatformTarget.FACEBOOK: Platform.FACEBOOK,
        PlatformTarget.TWITTER: Platform.TWITTER
    }
    return mapping[target]


@router.get("/", response_model=PostListResponse)
async def get_posts(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    status: Optional[PostStatus] = None,
    platform: Optional[PlatformTarget] = None,
    current_user: User = Depends(get_current_user)
):
    """Get all posts for the current user"""
    query = {"user_id": str(current_user.id)}
    
    if status:
        query["status"] = status
    
    if platform:
        query["platforms"] = platform
    
    # Get total count
    total = await Post.find(query).count()
    
    # Get paginated posts
    posts = await Post.find(query).sort(
        -Post.created_at
    ).skip(
        (page - 1) * per_page
    ).limit(per_page).to_list()
    
    return PostListResponse(
        posts=[
            PostResponse(
                id=str(post.id),
                content=post.content,
                media=post.media,
                platforms=post.platforms,
                status=post.status,
                scheduled_for=post.scheduled_for,
                platform_results=post.platform_results,
                hashtags=post.hashtags,
                created_at=post.created_at,
                updated_at=post.updated_at,
                published_at=post.published_at
            )
            for post in posts
        ],
        total=total,
        page=page,
        per_page=per_page
    )


@router.get("/calendar")
async def get_calendar_posts(
    start_date: datetime = Query(...),
    end_date: datetime = Query(...),
    current_user: User = Depends(get_current_user)
):
    """Get posts for calendar view"""
    posts = await Post.find(
        Post.user_id == str(current_user.id),
        Post.scheduled_for >= start_date,
        Post.scheduled_for <= end_date
    ).sort(Post.scheduled_for).to_list()
    
    return [
        {
            "id": str(post.id),
            "content": post.content[:100] + "..." if len(post.content) > 100 else post.content,
            "platforms": post.platforms,
            "status": post.status,
            "scheduled_for": post.scheduled_for,
            "media_count": len(post.media)
        }
        for post in posts
    ]


@router.get("/{post_id}", response_model=PostResponse)
async def get_post(
    post_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get a specific post"""
    post = await Post.get(post_id)
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    if post.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view this post"
        )
    
    return PostResponse(
        id=str(post.id),
        content=post.content,
        media=post.media,
        platforms=post.platforms,
        status=post.status,
        scheduled_for=post.scheduled_for,
        platform_results=post.platform_results,
        hashtags=post.hashtags,
        created_at=post.created_at,
        updated_at=post.updated_at,
        published_at=post.published_at
    )


@router.post("/", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
async def create_post(
    post_data: PostCreate,
    current_user: User = Depends(get_current_user)
):
    """Create a new post (draft or scheduled)"""
    # Verify user has connected accounts for selected platforms
    for platform_target in post_data.platforms:
        platform = get_platform_from_target(platform_target)
        account = await SocialAccount.find_one(
            SocialAccount.user_id == str(current_user.id),
            SocialAccount.platform == platform,
            SocialAccount.is_active == True
        )
        if not account:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No connected {platform_target.value} account"
            )
    
    # Determine status
    post_status = PostStatus.DRAFT
    if post_data.scheduled_for:
        if post_data.scheduled_for <= datetime.utcnow():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Scheduled time must be in the future"
            )
        post_status = PostStatus.SCHEDULED
    
    post = Post(
        user_id=str(current_user.id),
        content=post_data.content,
        media=post_data.media,
        platforms=post_data.platforms,
        status=post_status,
        scheduled_for=post_data.scheduled_for,
        hashtags=post_data.hashtags
    )
    await post.insert()
    
    return PostResponse(
        id=str(post.id),
        content=post.content,
        media=post.media,
        platforms=post.platforms,
        status=post.status,
        scheduled_for=post.scheduled_for,
        platform_results=post.platform_results,
        hashtags=post.hashtags,
        created_at=post.created_at,
        updated_at=post.updated_at,
        published_at=post.published_at
    )


@router.put("/{post_id}", response_model=PostResponse)
async def update_post(
    post_id: str,
    post_data: PostUpdate,
    current_user: User = Depends(get_current_user)
):
    """Update a post (only drafts and scheduled posts can be updated)"""
    post = await Post.get(post_id)
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    if post.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this post"
        )
    
    if post.status not in [PostStatus.DRAFT, PostStatus.SCHEDULED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot update a post that has been published or is publishing"
        )
    
    # Update fields
    if post_data.content is not None:
        post.content = post_data.content
    if post_data.media is not None:
        post.media = post_data.media
    if post_data.platforms is not None:
        post.platforms = post_data.platforms
    if post_data.hashtags is not None:
        post.hashtags = post_data.hashtags
    if post_data.scheduled_for is not None:
        if post_data.scheduled_for <= datetime.utcnow():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Scheduled time must be in the future"
            )
        post.scheduled_for = post_data.scheduled_for
        post.status = PostStatus.SCHEDULED
    
    post.updated_at = datetime.utcnow()
    await post.save()
    
    return PostResponse(
        id=str(post.id),
        content=post.content,
        media=post.media,
        platforms=post.platforms,
        status=post.status,
        scheduled_for=post.scheduled_for,
        platform_results=post.platform_results,
        hashtags=post.hashtags,
        created_at=post.created_at,
        updated_at=post.updated_at,
        published_at=post.published_at
    )


@router.post("/{post_id}/publish", response_model=PostResponse)
async def publish_post_now(
    post_id: str,
    current_user: User = Depends(get_current_user)
):
    """Publish a post immediately"""
    post = await Post.get(post_id)
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    if post.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to publish this post"
        )
    
    if post.status == PostStatus.PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Post has already been published"
        )
    
    # Update status to publishing
    post.status = PostStatus.PUBLISHING
    await post.save()
    
    # Publish to each platform
    results = []
    
    for platform_target in post.platforms:
        platform = get_platform_from_target(platform_target)
        account = await SocialAccount.find_one(
            SocialAccount.user_id == str(current_user.id),
            SocialAccount.platform == platform,
            SocialAccount.is_active == True
        )
        
        if not account:
            from app.models.post import PlatformPostResult
            results.append(PlatformPostResult(
                platform=platform_target,
                success=False,
                error_message=f"No connected {platform_target.value} account"
            ))
            continue
        
        # Get appropriate publisher
        if platform == Platform.INSTAGRAM:
            publisher = InstagramPublisher(account)
        elif platform == Platform.FACEBOOK:
            publisher = FacebookPublisher(account)
        elif platform == Platform.TWITTER:
            publisher = TwitterPublisher(account)
        else:
            continue
        
        # Publish
        result = await publisher.publish(
            content=post.content,
            media=post.media,
            hashtags=post.hashtags
        )
        results.append(result)
    
    # Update post with results
    post.platform_results = results
    post.status = PostStatus.PUBLISHED if any(r.success for r in results) else PostStatus.FAILED
    post.published_at = datetime.utcnow() if post.status == PostStatus.PUBLISHED else None
    post.updated_at = datetime.utcnow()
    await post.save()
    
    return PostResponse(
        id=str(post.id),
        content=post.content,
        media=post.media,
        platforms=post.platforms,
        status=post.status,
        scheduled_for=post.scheduled_for,
        platform_results=post.platform_results,
        hashtags=post.hashtags,
        created_at=post.created_at,
        updated_at=post.updated_at,
        published_at=post.published_at
    )


@router.delete("/{post_id}")
async def delete_post(
    post_id: str,
    current_user: User = Depends(get_current_user)
):
    """Delete a post"""
    post = await Post.get(post_id)
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    if post.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this post"
        )
    
    await post.delete()
    
    return {"success": True, "message": "Post deleted successfully"}


@router.post("/upload-media")
async def upload_media(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    """Upload media file and return URL"""
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/gif", "video/mp4", "video/quicktime"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type {file.content_type} not allowed"
        )
    
    # Generate unique filename
    ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    
    # Create upload directory
    upload_dir = os.path.join(settings.UPLOAD_DIR, str(current_user.id))
    os.makedirs(upload_dir, exist_ok=True)
    
    # Save file
    file_path = os.path.join(upload_dir, filename)
    with open(file_path, "wb") as f:
        content = await file.read()
        if len(content) > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File too large"
            )
        f.write(content)
    
    # Determine media type
    media_type = MediaType.VIDEO if file.content_type.startswith("video") else MediaType.IMAGE
    
    # In production, you would upload to S3/Cloudinary and return that URL
    # For now, return local path (needs static file serving setup)
    url = f"/uploads/{current_user.id}/{filename}"
    
    return {
        "url": url,
        "type": media_type,
        "filename": filename
    }


