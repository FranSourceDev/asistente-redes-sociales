from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel

from app.models.user import User
from app.models.post import Post, PostStatus, PlatformTarget
from app.models.social_account import SocialAccount, Platform
from app.services.auth import get_current_user
from app.services.instagram import InstagramPublisher
from app.services.facebook import FacebookPublisher
from app.services.twitter import TwitterPublisher

router = APIRouter()


class PlatformMetrics(BaseModel):
    platform: str
    followers: Optional[int] = None
    impressions: Optional[int] = None
    engagement: Optional[int] = None
    reach: Optional[int] = None
    profile_views: Optional[int] = None


class PostMetrics(BaseModel):
    post_id: str
    platform: str
    impressions: Optional[int] = None
    likes: Optional[int] = None
    comments: Optional[int] = None
    shares: Optional[int] = None
    saves: Optional[int] = None
    engagement_rate: Optional[float] = None


class DashboardStats(BaseModel):
    total_posts: int
    published_posts: int
    scheduled_posts: int
    draft_posts: int
    failed_posts: int
    connected_accounts: int
    posts_this_week: int
    posts_this_month: int


class AnalyticsOverview(BaseModel):
    stats: DashboardStats
    platform_metrics: List[PlatformMetrics]
    recent_performance: List[Dict[str, Any]]


@router.get("/dashboard", response_model=AnalyticsOverview)
async def get_dashboard_analytics(current_user: User = Depends(get_current_user)):
    """Get overview analytics for the dashboard"""
    user_id = str(current_user.id)
    
    # Get post statistics
    total_posts = await Post.find(Post.user_id == user_id).count()
    published_posts = await Post.find(
        Post.user_id == user_id, 
        Post.status == PostStatus.PUBLISHED
    ).count()
    scheduled_posts = await Post.find(
        Post.user_id == user_id, 
        Post.status == PostStatus.SCHEDULED
    ).count()
    draft_posts = await Post.find(
        Post.user_id == user_id, 
        Post.status == PostStatus.DRAFT
    ).count()
    failed_posts = await Post.find(
        Post.user_id == user_id, 
        Post.status == PostStatus.FAILED
    ).count()
    
    # Connected accounts
    connected_accounts = await SocialAccount.find(
        SocialAccount.user_id == user_id,
        SocialAccount.is_active == True
    ).count()
    
    # Posts this week and month
    now = datetime.utcnow()
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)
    
    posts_this_week = await Post.find(
        Post.user_id == user_id,
        Post.created_at >= week_ago
    ).count()
    
    posts_this_month = await Post.find(
        Post.user_id == user_id,
        Post.created_at >= month_ago
    ).count()
    
    # Platform metrics (try to fetch from APIs)
    platform_metrics = []
    accounts = await SocialAccount.find(
        SocialAccount.user_id == user_id,
        SocialAccount.is_active == True
    ).to_list()
    
    for account in accounts:
        try:
            if account.platform == Platform.INSTAGRAM:
                publisher = InstagramPublisher(account)
                insights = await publisher.get_account_insights()
                metrics_data = insights.get("data", [])
                
                platform_metrics.append(PlatformMetrics(
                    platform="instagram",
                    impressions=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "impressions"), None),
                    reach=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "reach"), None),
                    profile_views=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "profile_views"), None),
                    followers=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "follower_count"), None)
                ))
                
            elif account.platform == Platform.FACEBOOK:
                publisher = FacebookPublisher(account)
                insights = await publisher.get_page_insights()
                metrics_data = insights.get("data", [])
                
                platform_metrics.append(PlatformMetrics(
                    platform="facebook",
                    impressions=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "page_impressions"), None),
                    engagement=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "page_engaged_users"), None),
                    followers=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "page_fans"), None),
                    profile_views=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "page_views_total"), None)
                ))
                
            elif account.platform == Platform.TWITTER:
                publisher = TwitterPublisher(account)
                user_data = await publisher.get_user_metrics()
                public_metrics = user_data.get("data", {}).get("public_metrics", {})
                
                platform_metrics.append(PlatformMetrics(
                    platform="twitter",
                    followers=public_metrics.get("followers_count")
                ))
                
        except Exception as e:
            # If API call fails, add platform with no metrics
            platform_metrics.append(PlatformMetrics(
                platform=account.platform.value
            ))
    
    # Recent post performance
    recent_posts = await Post.find(
        Post.user_id == user_id,
        Post.status == PostStatus.PUBLISHED
    ).sort(-Post.published_at).limit(5).to_list()
    
    recent_performance = [
        {
            "id": str(post.id),
            "content": post.content[:50] + "..." if len(post.content) > 50 else post.content,
            "platforms": [p.value for p in post.platforms],
            "published_at": post.published_at,
            "results": [
                {
                    "platform": r.platform.value,
                    "success": r.success,
                    "post_url": r.post_url
                }
                for r in post.platform_results
            ]
        }
        for post in recent_posts
    ]
    
    return AnalyticsOverview(
        stats=DashboardStats(
            total_posts=total_posts,
            published_posts=published_posts,
            scheduled_posts=scheduled_posts,
            draft_posts=draft_posts,
            failed_posts=failed_posts,
            connected_accounts=connected_accounts,
            posts_this_week=posts_this_week,
            posts_this_month=posts_this_month
        ),
        platform_metrics=platform_metrics,
        recent_performance=recent_performance
    )


@router.get("/posts/{post_id}/metrics", response_model=List[PostMetrics])
async def get_post_metrics(
    post_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get metrics for a specific published post"""
    post = await Post.get(post_id)
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    if post.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized"
        )
    
    if post.status != PostStatus.PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Post has not been published yet"
        )
    
    metrics = []
    
    for result in post.platform_results:
        if not result.success or not result.post_id:
            continue
        
        platform = result.platform
        account = await SocialAccount.find_one(
            SocialAccount.user_id == str(current_user.id),
            SocialAccount.platform == Platform(platform.value),
            SocialAccount.is_active == True
        )
        
        if not account:
            continue
        
        try:
            if platform == PlatformTarget.INSTAGRAM:
                publisher = InstagramPublisher(account)
                insights = await publisher.get_insights(result.post_id)
                metrics_data = insights.get("data", [])
                
                metrics.append(PostMetrics(
                    post_id=result.post_id,
                    platform="instagram",
                    impressions=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "impressions"), None),
                    engagement=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "engagement"), None),
                    saves=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "saved"), None)
                ))
                
            elif platform == PlatformTarget.FACEBOOK:
                publisher = FacebookPublisher(account)
                insights = await publisher.get_post_insights(result.post_id)
                metrics_data = insights.get("data", [])
                
                metrics.append(PostMetrics(
                    post_id=result.post_id,
                    platform="facebook",
                    impressions=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "post_impressions"), None),
                    engagement=next((m["values"][0]["value"] for m in metrics_data if m["name"] == "post_engaged_users"), None)
                ))
                
            elif platform == PlatformTarget.TWITTER:
                publisher = TwitterPublisher(account)
                tweet_data = await publisher.get_tweet_metrics(result.post_id)
                public_metrics = tweet_data.get("data", {}).get("public_metrics", {})
                
                metrics.append(PostMetrics(
                    post_id=result.post_id,
                    platform="twitter",
                    impressions=public_metrics.get("impression_count"),
                    likes=public_metrics.get("like_count"),
                    comments=public_metrics.get("reply_count"),
                    shares=public_metrics.get("retweet_count")
                ))
                
        except Exception as e:
            # If API call fails, add basic metrics
            metrics.append(PostMetrics(
                post_id=result.post_id,
                platform=platform.value
            ))
    
    return metrics


@router.get("/platform/{platform}")
async def get_platform_analytics(
    platform: str,
    period: str = Query("week", enum=["day", "week", "month"]),
    current_user: User = Depends(get_current_user)
):
    """Get detailed analytics for a specific platform"""
    try:
        platform_enum = Platform(platform)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid platform"
        )
    
    account = await SocialAccount.find_one(
        SocialAccount.user_id == str(current_user.id),
        SocialAccount.platform == platform_enum,
        SocialAccount.is_active == True
    )
    
    if not account:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No connected {platform} account"
        )
    
    # Calculate date range
    now = datetime.utcnow()
    if period == "day":
        start_date = now - timedelta(days=1)
    elif period == "week":
        start_date = now - timedelta(days=7)
    else:
        start_date = now - timedelta(days=30)
    
    # Get posts for this platform in the period
    posts = await Post.find(
        Post.user_id == str(current_user.id),
        Post.status == PostStatus.PUBLISHED,
        Post.published_at >= start_date,
        {"platforms": platform_enum.value}
    ).to_list()
    
    # Get platform-specific insights
    insights = {}
    try:
        if platform_enum == Platform.INSTAGRAM:
            publisher = InstagramPublisher(account)
            insights = await publisher.get_account_insights()
        elif platform_enum == Platform.FACEBOOK:
            publisher = FacebookPublisher(account)
            insights = await publisher.get_page_insights(period)
        elif platform_enum == Platform.TWITTER:
            publisher = TwitterPublisher(account)
            insights = await publisher.get_user_metrics()
    except:
        pass
    
    return {
        "platform": platform,
        "period": period,
        "account": {
            "username": account.username,
            "display_name": account.display_name,
            "profile_picture_url": account.profile_picture_url
        },
        "posts_count": len(posts),
        "insights": insights,
        "posts": [
            {
                "id": str(post.id),
                "content": post.content[:100],
                "published_at": post.published_at,
                "result": next(
                    (r for r in post.platform_results if r.platform.value == platform),
                    None
                )
            }
            for post in posts
        ]
    }


@router.get("/summary")
async def get_analytics_summary(
    current_user: User = Depends(get_current_user)
):
    """Get a quick summary of all analytics"""
    user_id = str(current_user.id)
    
    # Last 30 days stats
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    # Posts per day for the last 30 days
    posts = await Post.find(
        Post.user_id == user_id,
        Post.created_at >= thirty_days_ago
    ).to_list()
    
    # Group by date
    posts_by_date = {}
    for post in posts:
        date_key = post.created_at.strftime("%Y-%m-%d")
        if date_key not in posts_by_date:
            posts_by_date[date_key] = {"total": 0, "published": 0}
        posts_by_date[date_key]["total"] += 1
        if post.status == PostStatus.PUBLISHED:
            posts_by_date[date_key]["published"] += 1
    
    # Platform distribution
    platform_counts = {
        "instagram": 0,
        "facebook": 0,
        "twitter": 0
    }
    for post in posts:
        for platform in post.platforms:
            platform_counts[platform.value] += 1
    
    # Success rate
    published_posts = [p for p in posts if p.status == PostStatus.PUBLISHED]
    total_results = sum(len(p.platform_results) for p in published_posts)
    successful_results = sum(
        len([r for r in p.platform_results if r.success]) 
        for p in published_posts
    )
    success_rate = (successful_results / total_results * 100) if total_results > 0 else 0
    
    return {
        "period": "30_days",
        "total_posts": len(posts),
        "published_posts": len(published_posts),
        "success_rate": round(success_rate, 1),
        "posts_by_date": posts_by_date,
        "platform_distribution": platform_counts,
        "avg_posts_per_day": round(len(posts) / 30, 1)
    }


