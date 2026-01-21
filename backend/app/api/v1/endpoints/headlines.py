from typing import List

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.models.headline import Headline
from app.models.meeting import Meeting
from app.schemas.headline import HeadlineCreate, HeadlineRead

router = APIRouter()


@router.get("/meetings/{meeting_id}/headlines", response_model=List[HeadlineRead])
async def list_meeting_headlines(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> List[Headline]:
    """List all headlines for a meeting."""
    # Verify meeting exists
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    result = await db.execute(
        select(Headline)
        .where(Headline.meeting_id == meeting_id)
        .order_by(Headline.created_at)
    )
    return list(result.scalars().all())


@router.post("/meetings/{meeting_id}/headlines", response_model=HeadlineRead, status_code=status.HTTP_201_CREATED)
async def create_headline(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
    headline_in: HeadlineCreate,
) -> Headline:
    """Create a new headline for a meeting."""
    # Verify meeting exists
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    headline = Headline(
        meeting_id=meeting_id,
        user_id=headline_in.user_id,
        type=headline_in.type,
        content=headline_in.content,
    )
    db.add(headline)
    await db.commit()
    await db.refresh(headline)
    return headline


@router.delete("/headlines/{headline_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_headline(
    db: DBSession,
    current_user: CurrentUser,
    headline_id: int,
) -> None:
    """Delete a headline."""
    result = await db.execute(select(Headline).where(Headline.id == headline_id))
    headline = result.scalar_one_or_none()
    if not headline:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Headline not found",
        )

    # Check if user owns the headline or is admin
    if headline.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )

    await db.delete(headline)
    await db.commit()
