from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import AdminUser, CurrentUser, DBSession
from app.core.authorization import check_org_access, get_user_org_id
from app.models.organization import Organization
from app.models.team import Team
from app.models.user import User
from app.schemas.team import TeamCreate, TeamRead, TeamUpdate
from app.schemas.user import UserRead

router = APIRouter()


@router.get("/", response_model=List[TeamRead])
async def list_teams(
    db: DBSession,
    current_user: CurrentUser,
    org_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Team]:
    """List teams within the user's organization."""
    user_org_id = get_user_org_id(current_user)

    query = select(Team).where(Team.is_active == True)

    # Scope to user's organization
    if user_org_id:
        query = query.where(Team.organization_id == user_org_id)

    if org_id:
        check_org_access(current_user, org_id, "list teams in")
        query = query.where(Team.organization_id == org_id)

    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=TeamRead, status_code=status.HTTP_201_CREATED)
async def create_team(
    db: DBSession,
    current_user: AdminUser,
    team_in: TeamCreate,
) -> Team:
    """Create a new team (admin only). Organization must exist and belong to user."""
    # Validate organization exists
    org_result = await db.execute(
        select(Organization).where(Organization.id == team_in.organization_id)
    )
    if not org_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Organization not found",
        )

    check_org_access(current_user, team_in.organization_id, "create teams in")

    team = Team(**team_in.model_dump())
    db.add(team)
    await db.commit()
    await db.refresh(team)
    return team


@router.get("/{team_id}", response_model=TeamRead)
async def get_team(
    db: DBSession,
    current_user: CurrentUser,
    team_id: int,
) -> Team:
    """Get team by ID (must be in user's organization)."""
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    check_org_access(current_user, team.organization_id, "access")
    return team


@router.put("/{team_id}", response_model=TeamRead)
async def update_team(
    db: DBSession,
    current_user: AdminUser,
    team_id: int,
    team_in: TeamUpdate,
) -> Team:
    """Update team (admin only, must be in same organization)."""
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    check_org_access(current_user, team.organization_id, "modify")

    update_data = team_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(team, field, value)

    await db.commit()
    await db.refresh(team)
    return team


@router.delete("/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_team(
    db: DBSession,
    current_user: AdminUser,
    team_id: int,
) -> None:
    """Delete team (admin only, must be in same organization)."""
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    check_org_access(current_user, team.organization_id, "delete")

    await db.delete(team)
    await db.commit()


@router.get("/{team_id}/members", response_model=List[UserRead])
async def list_team_members(
    db: DBSession,
    current_user: CurrentUser,
    team_id: int,
) -> List[User]:
    """List all members of a team (must be in same organization)."""
    team_result = await db.execute(select(Team).where(Team.id == team_id))
    team = team_result.scalar_one_or_none()
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    check_org_access(current_user, team.organization_id, "access members of")

    result = await db.execute(
        select(User).where(User.team_id == team_id, User.is_active == True)
    )
    return list(result.scalars().all())
