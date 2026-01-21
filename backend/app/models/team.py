from typing import TYPE_CHECKING, List

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.issue import Issue
    from app.models.meeting import Meeting
    from app.models.organization import Organization
    from app.models.rock import Rock
    from app.models.scorecard import Scorecard
    from app.models.user import User


class Team(Base):
    __tablename__ = "teams"

    organization_id: Mapped[int] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    meeting_day: Mapped[int] = mapped_column(default=1)  # 0=Sunday, 1=Monday, etc.
    meeting_time: Mapped[str] = mapped_column(String(5), default="09:00")  # HH:MM
    is_active: Mapped[bool] = mapped_column(default=True)

    # Relationships
    organization: Mapped["Organization"] = relationship(
        "Organization", back_populates="teams"
    )
    users: Mapped[List["User"]] = relationship(
        "User", back_populates="team", cascade="all, delete-orphan"
    )
    meetings: Mapped[List["Meeting"]] = relationship(
        "Meeting", back_populates="team", cascade="all, delete-orphan"
    )
    scorecards: Mapped[List["Scorecard"]] = relationship(
        "Scorecard", back_populates="team", cascade="all, delete-orphan"
    )
    rocks: Mapped[List["Rock"]] = relationship(
        "Rock", back_populates="team", cascade="all, delete-orphan"
    )
    issues: Mapped[List["Issue"]] = relationship(
        "Issue", back_populates="team", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Team(id={self.id}, name={self.name})>"
