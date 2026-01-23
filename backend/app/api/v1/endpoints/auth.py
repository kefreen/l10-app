import logging
import secrets
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Tuple

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select

logger = logging.getLogger(__name__)

from app.api.deps import DBSession, CurrentUser
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from app.models.organization import Organization
from app.models.team import Team
from app.models.user import User
from app.schemas.user import (
    ForgotPasswordRequest,
    OnboardRequest,
    OnboardResponse,
    ResetPasswordRequest,
    Token,
    UserCreate,
    UserLogin,
    UserRead,
)

router = APIRouter()


class _IPRateLimiter:
    """Simple in-memory rate limiter keyed by IP address."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._requests: Dict[str, List[datetime]] = defaultdict(list)

    def check(self, ip: str) -> None:
        now = datetime.utcnow()
        cutoff = now - timedelta(seconds=self.window_seconds)
        self._requests[ip] = [ts for ts in self._requests[ip] if ts > cutoff]
        if len(self._requests[ip]) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
            )
        self._requests[ip].append(now)


# Rate limiters: login=10/min, register/onboard=5/hour, forgot-password=3/hour
_login_limiter = _IPRateLimiter(max_requests=10, window_seconds=60)
_register_limiter = _IPRateLimiter(max_requests=5, window_seconds=3600)
_forgot_limiter = _IPRateLimiter(max_requests=3, window_seconds=3600)


def _get_client_ip(request: Request) -> str:
    """Get the client IP from the request."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(
    request: Request,
    db: DBSession,
    user_in: UserCreate,
) -> User:
    """Register a new user into an existing team."""
    _register_limiter.check(_get_client_ip(request))

    # Validate team exists
    team_result = await db.execute(select(Team).where(Team.id == user_in.team_id))
    team = team_result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team not found",
        )

    # Check if user already exists
    result = await db.execute(select(User).where(User.email == user_in.email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # New users joining an existing team are always members
    user = User(
        team_id=user_in.team_id,
        email=user_in.email,
        name=user_in.name,
        hashed_password=get_password_hash(user_in.password),
        role="member",
        avatar_url=user_in.avatar_url,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.post("/onboard", response_model=OnboardResponse, status_code=status.HTTP_201_CREATED)
async def onboard(
    request: Request,
    db: DBSession,
    data: OnboardRequest,
) -> Dict:
    """Register a new user with a new organization and team.

    This is the primary registration flow for new users. It creates an
    organization, a team within it, and the user as admin of that team
    in a single transaction.
    """
    _register_limiter.check(_get_client_ip(request))

    # Check if email already exists
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    try:
        # Create organization
        org = Organization(
            name=data.organization_name,
            timezone=data.timezone,
        )
        db.add(org)
        await db.flush()

        # Create team
        team = Team(
            organization_id=org.id,
            name=data.team_name,
        )
        db.add(team)
        await db.flush()

        # Create user as admin
        user = User(
            team_id=team.id,
            email=data.email,
            name=data.name,
            hashed_password=get_password_hash(data.password),
            role="admin",
            is_active=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

        return {
            "user": user,
            "organization_id": org.id,
            "organization_name": org.name,
            "team_id": team.id,
            "team_name": team.name,
        }
    except HTTPException:
        raise
    except Exception:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create account. Please try again.",
        )


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    db: DBSession,
    credentials: UserLogin,
) -> Token:
    """Login and get access token."""
    _login_limiter.check(_get_client_ip(request))

    result = await db.execute(select(User).where(User.email == credentials.email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )

    return Token(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/refresh", response_model=Token)
async def refresh_token(
    db: DBSession,
    refresh_token: str,
) -> Token:
    """Refresh access token using refresh token."""
    payload = decode_token(refresh_token)
    if payload is None or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    result = await db.execute(select(User).where(User.id == int(user_id)))
    user = result.scalar_one_or_none()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    return Token(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/logout")
async def logout(
    current_user: CurrentUser,
) -> Dict[str, str]:
    """Logout user (client should discard tokens)."""
    # In a real implementation, you might want to blacklist the token
    return {"message": "Successfully logged out"}


@router.post("/forgot-password")
async def forgot_password(
    request: Request,
    db: DBSession,
    forgot_data: ForgotPasswordRequest,
) -> Dict[str, str]:
    """Request a password reset token."""
    _forgot_limiter.check(_get_client_ip(request))

    result = await db.execute(select(User).where(User.email == forgot_data.email))
    user = result.scalar_one_or_none()

    # Always return success to avoid email enumeration
    if not user:
        return {"message": "If an account with that email exists, a reset token has been generated."}

    # Generate token and set expiration (1 hour)
    token = secrets.token_urlsafe(32)
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=1)
    await db.commit()

    response: Dict[str, str] = {
        "message": "If an account with that email exists, a reset token has been generated."
    }

    # In debug mode, return the token directly (no email service configured)
    if settings.DEBUG:
        response["reset_token"] = token

    return response


@router.post("/reset-password")
async def reset_password(
    db: DBSession,
    request: ResetPasswordRequest,
) -> Dict[str, str]:
    """Reset password using a valid reset token."""
    result = await db.execute(
        select(User).where(User.reset_token == request.token)
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token",
        )

    expires = user.reset_token_expires
    # Normalize timezone-naive datetimes (e.g. from SQLite) to UTC
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if not expires or expires < datetime.now(timezone.utc):
        # Clear expired token
        user.reset_token = None
        user.reset_token_expires = None
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token",
        )

    # Update password and clear token
    user.hashed_password = get_password_hash(request.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    await db.commit()

    return {"message": "Password has been reset successfully"}


@router.get("/me", response_model=UserRead)
async def get_current_user_info(
    current_user: CurrentUser,
) -> User:
    """Get current user info."""
    return current_user
