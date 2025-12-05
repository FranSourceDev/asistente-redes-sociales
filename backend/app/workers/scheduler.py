import asyncio
from datetime import datetime, timedelta
from celery import shared_task
from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie

from app.config import settings
from app.models.user import User
from app.models.post import Post, PostStatus, PlatformTarget
from app.models.social_account import SocialAccount, Platform
from app.services.instagram import InstagramPublisher
from app.services.facebook import FacebookPublisher
from app.services.twitter import TwitterPublisher


async def init_db():
    """Initialize database connection for workers"""
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    await init_beanie(
        database=client[settings.MONGODB_DB_NAME],
        document_models=[User, Post, SocialAccount]
    )
    return client


def get_platform_from_target(target: PlatformTarget) -> Platform:
    """Convert PlatformTarget to Platform enum"""
    mapping = {
        PlatformTarget.INSTAGRAM: Platform.INSTAGRAM,
        PlatformTarget.FACEBOOK: Platform.FACEBOOK,
        PlatformTarget.TWITTER: Platform.TWITTER
    }
    return mapping[target]


async def _publish_post(post: Post):
    """Publish a single post to all platforms"""
    results = []
    
    for platform_target in post.platforms:
        platform = get_platform_from_target(platform_target)
        account = await SocialAccount.find_one(
            SocialAccount.user_id == post.user_id,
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
    
    return results


async def _check_scheduled_posts():
    """Check and publish scheduled posts that are due"""
    client = await init_db()
    
    try:
        now = datetime.utcnow()
        
        # Find posts that are scheduled and due
        posts = await Post.find(
            Post.status == PostStatus.SCHEDULED,
            Post.scheduled_for <= now
        ).to_list()
        
        for post in posts:
            try:
                # Update status to publishing
                post.status = PostStatus.PUBLISHING
                await post.save()
                
                # Publish
                results = await _publish_post(post)
                
                # Update with results
                post.platform_results = results
                post.status = PostStatus.PUBLISHED if any(r.success for r in results) else PostStatus.FAILED
                post.published_at = datetime.utcnow() if post.status == PostStatus.PUBLISHED else None
                post.updated_at = datetime.utcnow()
                await post.save()
                
            except Exception as e:
                # Mark as failed
                post.status = PostStatus.FAILED
                post.updated_at = datetime.utcnow()
                await post.save()
                print(f"Failed to publish post {post.id}: {e}")
                
    finally:
        client.close()


async def _refresh_expiring_tokens():
    """Refresh social account tokens that are about to expire"""
    client = await init_db()
    
    try:
        # Find tokens expiring in the next 24 hours
        expiry_threshold = datetime.utcnow() + timedelta(hours=24)
        
        accounts = await SocialAccount.find(
            SocialAccount.token_expires_at <= expiry_threshold,
            SocialAccount.is_active == True
        ).to_list()
        
        for account in accounts:
            try:
                if account.platform == Platform.TWITTER and account.refresh_token:
                    from app.services.oauth import TwitterOAuth
                    
                    token_data = await TwitterOAuth.refresh_access_token(account.refresh_token)
                    account.access_token = token_data["access_token"]
                    account.refresh_token = token_data.get("refresh_token", account.refresh_token)
                    account.token_expires_at = datetime.utcnow() + timedelta(
                        seconds=token_data.get("expires_in", 7200)
                    )
                    account.updated_at = datetime.utcnow()
                    await account.save()
                    
                # Meta tokens are long-lived (60 days) and can be refreshed via API
                elif account.platform in [Platform.FACEBOOK, Platform.INSTAGRAM]:
                    from app.services.oauth import MetaOAuth
                    
                    try:
                        long_token_data = await MetaOAuth.get_long_lived_token(account.access_token)
                        account.access_token = long_token_data["access_token"]
                        account.token_expires_at = datetime.utcnow() + timedelta(
                            seconds=long_token_data.get("expires_in", 5184000)
                        )
                        account.updated_at = datetime.utcnow()
                        await account.save()
                    except:
                        # Token might not be refreshable, user needs to reconnect
                        pass
                        
            except Exception as e:
                print(f"Failed to refresh token for account {account.id}: {e}")
                
    finally:
        client.close()


@shared_task(name="app.workers.scheduler.check_scheduled_posts")
def check_scheduled_posts():
    """Celery task to check and publish scheduled posts"""
    asyncio.run(_check_scheduled_posts())


@shared_task(name="app.workers.scheduler.refresh_expiring_tokens")
def refresh_expiring_tokens():
    """Celery task to refresh expiring tokens"""
    asyncio.run(_refresh_expiring_tokens())


@shared_task(name="app.workers.scheduler.publish_post")
def publish_post_task(post_id: str):
    """Celery task to publish a specific post"""
    async def _publish():
        client = await init_db()
        try:
            post = await Post.get(post_id)
            if post and post.status in [PostStatus.DRAFT, PostStatus.SCHEDULED]:
                post.status = PostStatus.PUBLISHING
                await post.save()
                
                results = await _publish_post(post)
                
                post.platform_results = results
                post.status = PostStatus.PUBLISHED if any(r.success for r in results) else PostStatus.FAILED
                post.published_at = datetime.utcnow() if post.status == PostStatus.PUBLISHED else None
                post.updated_at = datetime.utcnow()
                await post.save()
        finally:
            client.close()
    
    asyncio.run(_publish())


