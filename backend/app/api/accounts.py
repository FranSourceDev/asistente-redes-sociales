from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime, timedelta

from app.models.user import User
from app.models.social_account import (
    SocialAccount, 
    Platform, 
    SocialAccountResponse,
    SocialAccountSummary
)
from app.services.auth import get_current_user
from app.services.oauth import (
    MetaOAuth, 
    TwitterOAuth,
    generate_state,
    generate_code_verifier,
    generate_code_challenge
)

router = APIRouter()

# In-memory storage for OAuth states (use Redis in production)
oauth_states = {}


@router.get("/", response_model=List[SocialAccountResponse])
async def get_connected_accounts(current_user: User = Depends(get_current_user)):
    """Get all connected social accounts for the current user"""
    accounts = await SocialAccount.find(
        SocialAccount.user_id == str(current_user.id)
    ).to_list()
    
    return [
        SocialAccountResponse(
            id=str(acc.id),
            platform=acc.platform,
            username=acc.username,
            display_name=acc.display_name,
            profile_picture_url=acc.profile_picture_url,
            is_active=acc.is_active,
            connected_at=acc.connected_at,
            page_id=acc.page_id
        )
        for acc in accounts
    ]


@router.get("/summary", response_model=List[SocialAccountSummary])
async def get_accounts_summary(current_user: User = Depends(get_current_user)):
    """Get a summary of connected accounts for dashboard display"""
    accounts = await SocialAccount.find(
        SocialAccount.user_id == str(current_user.id),
        SocialAccount.is_active == True
    ).to_list()
    
    # Create summary with all platforms
    summary = []
    connected_platforms = {acc.platform for acc in accounts}
    
    for platform in Platform:
        if platform in connected_platforms:
            acc = next(a for a in accounts if a.platform == platform)
            summary.append(SocialAccountSummary(
                platform=platform,
                username=acc.username,
                profile_picture_url=acc.profile_picture_url,
                is_connected=True
            ))
        else:
            summary.append(SocialAccountSummary(
                platform=platform,
                username="",
                is_connected=False
            ))
    
    return summary


# Meta OAuth (Facebook & Instagram)
@router.get("/connect/meta")
async def connect_meta(current_user: User = Depends(get_current_user)):
    """Initiate Meta OAuth flow for Facebook and Instagram"""
    state = generate_state()
    oauth_states[state] = {
        "user_id": str(current_user.id),
        "platform": "meta",
        "created_at": datetime.utcnow()
    }
    
    auth_url = MetaOAuth.get_authorization_url(state)
    return {"authorization_url": auth_url, "state": state}


@router.get("/callback/meta")
async def meta_callback(
    code: str = Query(...),
    state: str = Query(...)
):
    """Handle Meta OAuth callback"""
    # Verify state
    if state not in oauth_states:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired state"
        )
    
    state_data = oauth_states.pop(state)
    user_id = state_data["user_id"]
    
    try:
        # Exchange code for token
        token_data = await MetaOAuth.exchange_code(code)
        short_token = token_data["access_token"]
        
        # Get long-lived token
        long_token_data = await MetaOAuth.get_long_lived_token(short_token)
        access_token = long_token_data["access_token"]
        expires_in = long_token_data.get("expires_in", 5184000)  # Default 60 days
        
        # Get user info
        user_info = await MetaOAuth.get_user_info(access_token)
        
        # Get pages
        pages_data = await MetaOAuth.get_pages(access_token)
        pages = pages_data.get("data", [])
        
        connected_accounts = []
        
        # Save Facebook page accounts
        for page in pages:
            # Save Facebook account
            fb_account = await SocialAccount.find_one(
                SocialAccount.user_id == user_id,
                SocialAccount.platform == Platform.FACEBOOK,
                SocialAccount.page_id == page["id"]
            )
            
            if fb_account:
                fb_account.access_token = access_token
                fb_account.page_access_token = page["access_token"]
                fb_account.token_expires_at = datetime.utcnow() + timedelta(seconds=expires_in)
                fb_account.updated_at = datetime.utcnow()
                await fb_account.save()
            else:
                fb_account = SocialAccount(
                    user_id=user_id,
                    platform=Platform.FACEBOOK,
                    platform_user_id=user_info["id"],
                    username=page["name"],
                    display_name=page["name"],
                    profile_picture_url=page.get("picture", {}).get("data", {}).get("url"),
                    access_token=access_token,
                    page_id=page["id"],
                    page_access_token=page["access_token"],
                    token_expires_at=datetime.utcnow() + timedelta(seconds=expires_in)
                )
                await fb_account.insert()
            
            connected_accounts.append({
                "platform": "facebook",
                "page_name": page["name"],
                "page_id": page["id"]
            })
            
            # Check for Instagram business account
            if "instagram_business_account" in page:
                ig_data = await MetaOAuth.get_instagram_account(page["id"], page["access_token"])
                
                if ig_data:
                    ig_account = await SocialAccount.find_one(
                        SocialAccount.user_id == user_id,
                        SocialAccount.platform == Platform.INSTAGRAM,
                        SocialAccount.platform_user_id == ig_data["id"]
                    )
                    
                    if ig_account:
                        ig_account.access_token = page["access_token"]
                        ig_account.token_expires_at = datetime.utcnow() + timedelta(seconds=expires_in)
                        ig_account.updated_at = datetime.utcnow()
                        await ig_account.save()
                    else:
                        ig_account = SocialAccount(
                            user_id=user_id,
                            platform=Platform.INSTAGRAM,
                            platform_user_id=ig_data["id"],
                            username=ig_data.get("username", ""),
                            display_name=ig_data.get("name"),
                            profile_picture_url=ig_data.get("profile_picture_url"),
                            access_token=page["access_token"],
                            page_id=page["id"],
                            token_expires_at=datetime.utcnow() + timedelta(seconds=expires_in)
                        )
                        await ig_account.insert()
                    
                    connected_accounts.append({
                        "platform": "instagram",
                        "username": ig_data.get("username"),
                        "ig_id": ig_data["id"]
                    })
        
        return {
            "success": True,
            "message": "Accounts connected successfully",
            "connected_accounts": connected_accounts
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to connect Meta account: {str(e)}"
        )


# Twitter OAuth
@router.get("/connect/twitter")
async def connect_twitter(current_user: User = Depends(get_current_user)):
    """Initiate Twitter OAuth 2.0 flow with PKCE"""
    state = generate_state()
    code_verifier = generate_code_verifier()
    code_challenge = generate_code_challenge(code_verifier)
    
    oauth_states[state] = {
        "user_id": str(current_user.id),
        "platform": "twitter",
        "code_verifier": code_verifier,
        "created_at": datetime.utcnow()
    }
    
    auth_url = TwitterOAuth.get_authorization_url(state, code_challenge)
    return {"authorization_url": auth_url, "state": state}


@router.get("/callback/twitter")
async def twitter_callback(
    code: str = Query(...),
    state: str = Query(...)
):
    """Handle Twitter OAuth callback"""
    # Verify state
    if state not in oauth_states:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired state"
        )
    
    state_data = oauth_states.pop(state)
    user_id = state_data["user_id"]
    code_verifier = state_data["code_verifier"]
    
    try:
        # Exchange code for token
        token_data = await TwitterOAuth.exchange_code(code, code_verifier)
        access_token = token_data["access_token"]
        refresh_token = token_data.get("refresh_token")
        expires_in = token_data.get("expires_in", 7200)  # Default 2 hours
        
        # Get user info
        user_info = await TwitterOAuth.get_user_info(access_token)
        user_data = user_info.get("data", {})
        
        # Save or update Twitter account
        twitter_account = await SocialAccount.find_one(
            SocialAccount.user_id == user_id,
            SocialAccount.platform == Platform.TWITTER
        )
        
        if twitter_account:
            twitter_account.access_token = access_token
            twitter_account.refresh_token = refresh_token
            twitter_account.token_expires_at = datetime.utcnow() + timedelta(seconds=expires_in)
            twitter_account.username = user_data.get("username", "")
            twitter_account.display_name = user_data.get("name")
            twitter_account.profile_picture_url = user_data.get("profile_image_url")
            twitter_account.updated_at = datetime.utcnow()
            await twitter_account.save()
        else:
            twitter_account = SocialAccount(
                user_id=user_id,
                platform=Platform.TWITTER,
                platform_user_id=user_data.get("id", ""),
                username=user_data.get("username", ""),
                display_name=user_data.get("name"),
                profile_picture_url=user_data.get("profile_image_url"),
                access_token=access_token,
                refresh_token=refresh_token,
                token_expires_at=datetime.utcnow() + timedelta(seconds=expires_in)
            )
            await twitter_account.insert()
        
        return {
            "success": True,
            "message": "Twitter account connected successfully",
            "username": user_data.get("username")
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to connect Twitter account: {str(e)}"
        )


@router.delete("/{account_id}")
async def disconnect_account(
    account_id: str,
    current_user: User = Depends(get_current_user)
):
    """Disconnect a social account"""
    account = await SocialAccount.get(account_id)
    
    if not account:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found"
        )
    
    if account.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to disconnect this account"
        )
    
    await account.delete()
    
    return {"success": True, "message": "Account disconnected successfully"}


