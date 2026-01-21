from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DBSession
from app.models.scorecard import Scorecard, ScorecardEntry
from app.schemas.scorecard import (
    ScorecardCreate,
    ScorecardEntryCreate,
    ScorecardEntryRead,
    ScorecardRead,
    ScorecardUpdate,
    ScorecardWithHistory,
)

router = APIRouter()


@router.get("/", response_model=List[ScorecardRead])
async def list_scorecards(
    db: DBSession,
    current_user: CurrentUser,
    team_id: Optional[int] = None,
    owner_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Scorecard]:
    """List scorecards, optionally filtered by team or owner."""
    query = (
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.is_active == True)
    )
    if team_id:
        query = query.where(Scorecard.team_id == team_id)
    if owner_id:
        query = query.where(Scorecard.owner_id == owner_id)
    query = query.offset(skip).limit(limit)

    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=ScorecardRead, status_code=status.HTTP_201_CREATED)
async def create_scorecard(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_in: ScorecardCreate,
) -> Scorecard:
    """Create a new scorecard."""
    scorecard = Scorecard(**scorecard_in.model_dump())
    db.add(scorecard)
    await db.commit()
    # Reload with entries relationship for response schema
    result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.id == scorecard.id)
    )
    return result.scalar_one()


@router.get("/{scorecard_id}", response_model=ScorecardRead)
async def get_scorecard(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_id: int,
) -> Scorecard:
    """Get scorecard by ID."""
    result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.id == scorecard_id)
    )
    scorecard = result.scalar_one_or_none()
    if not scorecard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scorecard not found",
        )
    return scorecard


@router.put("/{scorecard_id}", response_model=ScorecardRead)
async def update_scorecard(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_id: int,
    scorecard_in: ScorecardUpdate,
) -> Scorecard:
    """Update scorecard."""
    result = await db.execute(select(Scorecard).where(Scorecard.id == scorecard_id))
    scorecard = result.scalar_one_or_none()
    if not scorecard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scorecard not found",
        )

    update_data = scorecard_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(scorecard, field, value)

    await db.commit()
    # Reload with entries relationship for response schema
    result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.id == scorecard_id)
    )
    return result.scalar_one()


@router.delete("/{scorecard_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_scorecard(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_id: int,
) -> None:
    """Delete scorecard."""
    result = await db.execute(select(Scorecard).where(Scorecard.id == scorecard_id))
    scorecard = result.scalar_one_or_none()
    if not scorecard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scorecard not found",
        )

    await db.delete(scorecard)
    await db.commit()


@router.post("/{scorecard_id}/entries", response_model=ScorecardEntryRead, status_code=status.HTTP_201_CREATED)
async def add_scorecard_entry(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_id: int,
    entry_in: ScorecardEntryCreate,
) -> ScorecardEntry:
    """Add a new entry to a scorecard."""
    # Verify scorecard exists
    result = await db.execute(select(Scorecard).where(Scorecard.id == scorecard_id))
    scorecard = result.scalar_one_or_none()
    if not scorecard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scorecard not found",
        )

    # Check if entry for this week already exists
    result = await db.execute(
        select(ScorecardEntry).where(
            ScorecardEntry.scorecard_id == scorecard_id,
            ScorecardEntry.week_date == entry_in.week_date,
        )
    )
    existing_entry = result.scalar_one_or_none()
    if existing_entry:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Entry for this week already exists",
        )

    # Determine if on track
    is_on_track = (
        entry_in.value >= scorecard.target
        if scorecard.is_higher_better
        else entry_in.value <= scorecard.target
    )

    entry = ScorecardEntry(
        scorecard_id=scorecard_id,
        week_date=entry_in.week_date,
        value=entry_in.value,
        is_on_track=is_on_track,
        notes=entry_in.notes,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


@router.get("/{scorecard_id}/history", response_model=ScorecardWithHistory)
async def get_scorecard_history(
    db: DBSession,
    current_user: CurrentUser,
    scorecard_id: int,
    limit: int = 13,  # Default to last 13 weeks (quarter)
) -> ScorecardWithHistory:
    """Get scorecard with historical entries for charting."""
    result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.id == scorecard_id)
    )
    scorecard = result.scalar_one_or_none()
    if not scorecard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scorecard not found",
        )

    # Get recent entries sorted by date
    result = await db.execute(
        select(ScorecardEntry)
        .where(ScorecardEntry.scorecard_id == scorecard_id)
        .order_by(ScorecardEntry.week_date.desc())
        .limit(limit)
    )
    entries = list(result.scalars().all())

    # Calculate trend and average
    avg_value = None
    trend = None
    if entries:
        values = [e.value for e in entries]
        avg_value = sum(values) / len(values)
        if len(entries) >= 2:
            recent_avg = sum(values[:3]) / min(3, len(values))
            older_avg = sum(values[3:6]) / min(3, len(values[3:6])) if len(values) > 3 else recent_avg
            if recent_avg > older_avg * 1.05:
                trend = "up"
            elif recent_avg < older_avg * 0.95:
                trend = "down"
            else:
                trend = "stable"

    return ScorecardWithHistory(
        **scorecard.__dict__,
        history=entries,
        trend=trend,
        avg_value=avg_value,
    )
