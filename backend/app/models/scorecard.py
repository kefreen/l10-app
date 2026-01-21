import enum
from datetime import date
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import Date, Enum, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.team import Team
    from app.models.user import User


class ScorecardFrequency(str, enum.Enum):
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"


class Scorecard(Base):
    __tablename__ = "scorecards"

    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id", ondelete="CASCADE"), nullable=False
    )
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    target: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="")  # e.g., "%", "$", "count"
    frequency: Mapped[ScorecardFrequency] = mapped_column(
        Enum(ScorecardFrequency), default=ScorecardFrequency.WEEKLY
    )
    is_higher_better: Mapped[bool] = mapped_column(default=True)
    is_active: Mapped[bool] = mapped_column(default=True)

    # Relationships
    team: Mapped["Team"] = relationship("Team", back_populates="scorecards")
    owner: Mapped["User"] = relationship("User", back_populates="scorecards")
    entries: Mapped[List["ScorecardEntry"]] = relationship(
        "ScorecardEntry", back_populates="scorecard", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Scorecard(id={self.id}, name={self.name})>"


class ScorecardEntry(Base):
    __tablename__ = "scorecard_entries"

    scorecard_id: Mapped[int] = mapped_column(
        ForeignKey("scorecards.id", ondelete="CASCADE"), nullable=False
    )
    week_date: Mapped[date] = mapped_column(Date, nullable=False)  # Start of week/period
    value: Mapped[float] = mapped_column(Float, nullable=False)
    is_on_track: Mapped[bool] = mapped_column(default=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    scorecard: Mapped["Scorecard"] = relationship("Scorecard", back_populates="entries")

    def __repr__(self) -> str:
        return f"<ScorecardEntry(id={self.id}, value={self.value})>"
