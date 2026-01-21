from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.models.rock import Rock, RockStatus
from app.schemas.rock import RockCreate, RockRead, RockStatusUpdate, RockUpdate

router = APIRouter()


@router.get("/", response_model=List[RockRead])
async def list_rocks(
    db: DBSession,
    current_user: CurrentUser,
    team_id: Optional[int] = None,
    owner_id: Optional[int] = None,
    quarter: Optional[str] = None,
    status_filter: Optional[RockStatus] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Rock]:
    """List rocks, optionally filtered by team, owner, quarter, or status."""
    query = select(Rock).where(Rock.is_active == True)
    if team_id:
        query = query.where(Rock.team_id == team_id)
    if owner_id:
        query = query.where(Rock.owner_id == owner_id)
    if quarter:
        query = query.where(Rock.quarter == quarter)
    if status_filter:
        query = query.where(Rock.status == status_filter)
    query = query.order_by(Rock.due_date).offset(skip).limit(limit)

    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=RockRead, status_code=status.HTTP_201_CREATED)
async def create_rock(
    db: DBSession,
    current_user: CurrentUser,
    rock_in: RockCreate,
) -> Rock:
    """Create a new rock (quarterly goal)."""
    rock = Rock(**rock_in.model_dump())
    db.add(rock)
    await db.commit()
    await db.refresh(rock)
    return rock


@router.get("/{rock_id}", response_model=RockRead)
async def get_rock(
    db: DBSession,
    current_user: CurrentUser,
    rock_id: int,
) -> Rock:
    """Get rock by ID."""
    result = await db.execute(select(Rock).where(Rock.id == rock_id))
    rock = result.scalar_one_or_none()
    if not rock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rock not found",
        )
    return rock


@router.put("/{rock_id}", response_model=RockRead)
async def update_rock(
    db: DBSession,
    current_user: CurrentUser,
    rock_id: int,
    rock_in: RockUpdate,
) -> Rock:
    """Update rock."""
    result = await db.execute(select(Rock).where(Rock.id == rock_id))
    rock = result.scalar_one_or_none()
    if not rock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rock not found",
        )

    update_data = rock_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(rock, field, value)

    await db.commit()
    await db.refresh(rock)
    return rock


@router.delete("/{rock_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_rock(
    db: DBSession,
    current_user: CurrentUser,
    rock_id: int,
) -> None:
    """Delete rock."""
    result = await db.execute(select(Rock).where(Rock.id == rock_id))
    rock = result.scalar_one_or_none()
    if not rock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rock not found",
        )

    await db.delete(rock)
    await db.commit()


@router.put("/{rock_id}/status", response_model=RockRead)
async def update_rock_status(
    db: DBSession,
    current_user: CurrentUser,
    rock_id: int,
    status_update: RockStatusUpdate,
) -> Rock:
    """Update rock status and optionally completion percentage."""
    result = await db.execute(select(Rock).where(Rock.id == rock_id))
    rock = result.scalar_one_or_none()
    if not rock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rock not found",
        )

    rock.status = status_update.status
    if status_update.completion_percentage is not None:
        rock.completion_percentage = status_update.completion_percentage

    # Auto-set completion to 100% if marked as completed
    if status_update.status == RockStatus.COMPLETED:
        rock.completion_percentage = 100

    await db.commit()
    await db.refresh(rock)
    return rock
