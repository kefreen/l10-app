import enum
from datetime import datetime
from typing import TYPE_CHECKING, Any, Dict, List, Optional

from sqlalchemy import DateTime, Enum, Float, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.headline import Headline
    from app.models.team import Team
    from app.models.todo import Todo


class MeetingStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class SectionType(str, enum.Enum):
    SEGUE = "segue"
    SCORECARD = "scorecard"
    ROCK_REVIEW = "rock_review"
    HEADLINES = "headlines"
    TODO_REVIEW = "todo_review"
    IDS = "ids"
    CONCLUDE = "conclude"


class Meeting(Base):
    __tablename__ = "meetings"

    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id", ondelete="CASCADE"), nullable=False
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[MeetingStatus] = mapped_column(
        Enum(MeetingStatus), default=MeetingStatus.SCHEDULED
    )
    current_section: Mapped[Optional[SectionType]] = mapped_column(
        Enum(SectionType), nullable=True
    )
    rating_avg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    notes_ai: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    settings_json: Mapped[Dict[str, Any]] = mapped_column(
        JSON, default=dict, nullable=False
    )

    # Relationships
    team: Mapped["Team"] = relationship("Team", back_populates="meetings")
    sections: Mapped[List["MeetingSection"]] = relationship(
        "MeetingSection", back_populates="meeting", cascade="all, delete-orphan"
    )
    headlines: Mapped[List["Headline"]] = relationship(
        "Headline", back_populates="meeting", cascade="all, delete-orphan"
    )
    todos: Mapped[List["Todo"]] = relationship(
        "Todo", back_populates="meeting", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Meeting(id={self.id}, status={self.status})>"


class MeetingSection(Base):
    __tablename__ = "meeting_sections"

    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False
    )
    section_type: Mapped[SectionType] = mapped_column(Enum(SectionType), nullable=False)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_minutes: Mapped[int] = mapped_column(default=5)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    data_json: Mapped[Dict[str, Any]] = mapped_column(
        JSON, default=dict, nullable=False
    )

    # Relationships
    meeting: Mapped["Meeting"] = relationship("Meeting", back_populates="sections")

    def __repr__(self) -> str:
        return f"<MeetingSection(id={self.id}, type={self.section_type})>"
