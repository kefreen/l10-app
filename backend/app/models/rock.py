import enum
from datetime import date
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Date, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.team import Team
    from app.models.user import User


class RockStatus(str, enum.Enum):
    ON_TRACK = "on_track"
    AT_RISK = "at_risk"
    OFF_TRACK = "off_track"
    COMPLETED = "completed"
    DROPPED = "dropped"


class Rock(Base):
    __tablename__ = "rocks"

    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id", ondelete="CASCADE"), nullable=False
    )
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    quarter: Mapped[str] = mapped_column(String(10), nullable=False)  # e.g., "Q1 2024"
    status: Mapped[RockStatus] = mapped_column(
        Enum(RockStatus), default=RockStatus.ON_TRACK
    )
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    completion_percentage: Mapped[int] = mapped_column(default=0)
    is_active: Mapped[bool] = mapped_column(default=True)

    # Relationships
    team: Mapped["Team"] = relationship("Team", back_populates="rocks")
    owner: Mapped["User"] = relationship("User", back_populates="rocks")

    def __repr__(self) -> str:
        return f"<Rock(id={self.id}, title={self.title[:30]})>"
