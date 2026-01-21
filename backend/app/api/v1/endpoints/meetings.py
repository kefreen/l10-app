from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DBSession
from app.core.config import settings
from app.models.meeting import Meeting, MeetingSection, MeetingStatus, SectionType
from app.schemas.meeting import (
    MeetingCreate,
    MeetingNextSectionResponse,
    MeetingRead,
    MeetingStartResponse,
    MeetingUpdate,
)

router = APIRouter()

# L10 section order and durations
L10_SECTIONS = [
    (SectionType.SEGUE, settings.L10_SEGUE_DURATION_MINUTES),
    (SectionType.SCORECARD, settings.L10_SCORECARD_DURATION_MINUTES),
    (SectionType.ROCK_REVIEW, settings.L10_ROCK_REVIEW_DURATION_MINUTES),
    (SectionType.HEADLINES, settings.L10_HEADLINES_DURATION_MINUTES),
    (SectionType.TODO_REVIEW, settings.L10_TODO_DURATION_MINUTES),
    (SectionType.IDS, settings.L10_IDS_DURATION_MINUTES),
    (SectionType.CONCLUDE, settings.L10_CONCLUDE_DURATION_MINUTES),
]


@router.get("/", response_model=List[MeetingRead])
async def list_meetings(
    db: DBSession,
    current_user: CurrentUser,
    team_id: Optional[int] = None,
    status_filter: Optional[MeetingStatus] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Meeting]:
    """List meetings, optionally filtered by team and status."""
    query = select(Meeting).options(selectinload(Meeting.sections))
    if team_id:
        query = query.where(Meeting.team_id == team_id)
    if status_filter:
        query = query.where(Meeting.status == status_filter)
    query = query.order_by(Meeting.scheduled_at.desc()).offset(skip).limit(limit)

    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=MeetingRead, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_in: MeetingCreate,
) -> Meeting:
    """Create a new meeting."""
    meeting = Meeting(**meeting_in.model_dump())
    db.add(meeting)
    await db.commit()

    # Refresh with sections relationship loaded
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting.id)
    )
    return result.scalar_one()


@router.get("/{meeting_id}", response_model=MeetingRead)
async def get_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> Meeting:
    """Get meeting by ID."""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )
    return meeting


@router.put("/{meeting_id}", response_model=MeetingRead)
async def update_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
    meeting_in: MeetingUpdate,
) -> Meeting:
    """Update meeting."""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    update_data = meeting_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(meeting, field, value)

    await db.commit()
    await db.refresh(meeting)
    return meeting


@router.delete("/{meeting_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> None:
    """Delete meeting."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    if meeting.status == MeetingStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete meeting in progress",
        )

    await db.delete(meeting)
    await db.commit()


@router.post("/{meeting_id}/start", response_model=MeetingStartResponse)
async def start_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> MeetingStartResponse:
    """Start a meeting and initialize all sections."""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    if meeting.status != MeetingStatus.SCHEDULED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Meeting cannot be started (current status: {meeting.status})",
        )

    # Create all L10 sections
    for section_type, duration in L10_SECTIONS:
        section = MeetingSection(
            meeting_id=meeting.id,
            section_type=section_type,
            duration_minutes=duration,
        )
        db.add(section)

    # Update meeting status
    meeting.status = MeetingStatus.IN_PROGRESS
    meeting.started_at = datetime.now(timezone.utc)
    meeting.current_section = SectionType.SEGUE

    # Start first section
    first_section = MeetingSection(
        meeting_id=meeting.id,
        section_type=SectionType.SEGUE,
        duration_minutes=settings.L10_SEGUE_DURATION_MINUTES,
        started_at=datetime.now(timezone.utc),
    )
    db.add(first_section)

    await db.commit()
    await db.refresh(meeting)

    return MeetingStartResponse(
        meeting=meeting,
        message="Meeting started successfully",
    )


@router.post("/{meeting_id}/next-section", response_model=MeetingNextSectionResponse)
async def advance_section(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> MeetingNextSectionResponse:
    """Advance to the next section in the L10 meeting."""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    if meeting.status != MeetingStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Meeting is not in progress",
        )

    # Find current section index
    section_types = [s[0] for s in L10_SECTIONS]
    current_index = section_types.index(meeting.current_section) if meeting.current_section else 0

    # End current section
    for section in meeting.sections:
        if section.section_type == meeting.current_section and section.ended_at is None:
            section.ended_at = datetime.now(timezone.utc)
            break

    previous_section = meeting.current_section

    # Move to next section
    if current_index < len(section_types) - 1:
        next_section_type = section_types[current_index + 1]
        next_duration = L10_SECTIONS[current_index + 1][1]

        meeting.current_section = next_section_type

        # Start new section
        new_section = MeetingSection(
            meeting_id=meeting.id,
            section_type=next_section_type,
            duration_minutes=next_duration,
            started_at=datetime.now(timezone.utc),
        )
        db.add(new_section)

        message = f"Advanced to {next_section_type.value} section"
    else:
        message = "Already at last section (conclude)"

    await db.commit()
    await db.refresh(meeting)

    return MeetingNextSectionResponse(
        meeting=meeting,
        previous_section=previous_section,
        current_section=meeting.current_section,
        message=message,
    )


@router.post("/{meeting_id}/end", response_model=MeetingRead)
async def end_meeting(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
    rating: Optional[float] = None,
) -> Meeting:
    """End a meeting."""
    result = await db.execute(
        select(Meeting)
        .options(selectinload(Meeting.sections))
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    if meeting.status != MeetingStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Meeting is not in progress",
        )

    # End any open sections
    for section in meeting.sections:
        if section.ended_at is None:
            section.ended_at = datetime.now(timezone.utc)

    meeting.status = MeetingStatus.COMPLETED
    meeting.ended_at = datetime.now(timezone.utc)
    if rating is not None:
        meeting.rating_avg = rating

    await db.commit()
    await db.refresh(meeting)
    return meeting


@router.get("/{meeting_id}/notes", response_model=dict)
async def get_meeting_notes(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> dict:
    """Get AI-generated meeting notes."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    return {
        "meeting_id": meeting_id,
        "notes": meeting.notes_ai or "No notes available yet",
        "status": meeting.status.value,
    }
