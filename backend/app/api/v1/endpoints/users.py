from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import AdminUser, CurrentUser, DBSession
from app.core.authorization import check_org_access, get_user_org_id
from app.core.security import get_password_hash
from app.models.team import Team
from app.models.user import User
from app.schemas.user import UserCreate, UserRead, UserUpdate

router = APIRouter()


@router.get("/", response_model=List[UserRead])
async def list_users(
    db: DBSession,
    current_user: CurrentUser,
    team_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[User]:
    """List users within the current user's organization."""
    user_org_id = get_user_org_id(current_user)

    query = select(User).where(User.is_active == True)

    if team_id:
        # Validate the team belongs to user's org
        team_result = await db.execute(select(Team).where(Team.id == team_id))
        team = team_result.scalar_one_or_none()
        if not team:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Team not found",
            )
        check_org_access(current_user, team.organization_id, "list users in")
        query = query.where(User.team_id == team_id)
    elif user_org_id:
        # Scope to user's organization teams
        org_teams = await db.execute(
            select(Team.id).where(Team.organization_id == user_org_id)
        )
        team_ids = [t[0] for t in org_teams.all()]
        if team_ids:
            query = query.where(User.team_id.in_(team_ids))

    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def create_user(
    db: DBSession,
    current_user: AdminUser,
    user_in: UserCreate,
) -> User:
    """Create a new user (admin only, team must exist and be in same org)."""
    # Validate team exists
    team_result = await db.execute(select(Team).where(Team.id == user_in.team_id))
    team = team_result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team not found",
        )

    check_org_access(current_user, team.organization_id, "create users in")

    # Check if email already exists
    result = await db.execute(select(User).where(User.email == user_in.email))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    user = User(
        team_id=user_in.team_id,
        email=user_in.email,
        name=user_in.name,
        hashed_password=get_password_hash(user_in.password),
        role=user_in.role,
        avatar_url=user_in.avatar_url,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.get("/{user_id}", response_model=UserRead)
async def get_user(
    db: DBSession,
    current_user: CurrentUser,
    user_id: int,
) -> User:
    """Get user by ID (must be in same organization)."""
    result = await db.execute(
        select(User).options(selectinload(User.team)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    target_org_id = user.team.organization_id if user.team else None
    check_org_access(current_user, target_org_id, "access")

    return user


@router.put("/{user_id}", response_model=UserRead)
async def update_user(
    db: DBSession,
    current_user: CurrentUser,
    user_id: int,
    user_in: UserUpdate,
) -> User:
    """Update user (users can update themselves, admins can update org members)."""
    result = await db.execute(
        select(User).options(selectinload(User.team)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Check permissions: self-update or admin of same org
    if current_user.id != user_id:
        if current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        target_org_id = user.team.organization_id if user.team else None
        check_org_access(current_user, target_org_id, "modify users in")

    # Non-admins cannot change their own role
    if current_user.role != "admin" and user_in.role is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot change role",
        )

    update_data = user_in.model_dump(exclude_unset=True)

    # Hash password if provided
    if "password" in update_data:
        update_data["hashed_password"] = get_password_hash(update_data.pop("password"))

    for field, value in update_data.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    db: DBSession,
    current_user: AdminUser,
    user_id: int,
) -> None:
    """Delete user (admin only, must be in same organization)."""
    result = await db.execute(
        select(User).options(selectinload(User.team)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Prevent deleting yourself
    if current_user.id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete yourself",
        )

    target_org_id = user.team.organization_id if user.team else None
    check_org_access(current_user, target_org_id, "delete users in")

    await db.delete(user)
    await db.commit()
