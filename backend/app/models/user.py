from datetime import datetime
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.headline import Headline
    from app.models.issue import Issue
    from app.models.rock import Rock
    from app.models.scorecard import Scorecard
    from app.models.team import Team
    from app.models.todo import Todo


class User(Base):
    __tablename__ = "users"

    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id", ondelete="CASCADE"), nullable=False
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="member")  # admin, member
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    reset_token: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    reset_token_expires: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    team: Mapped["Team"] = relationship("Team", back_populates="users")
    scorecards: Mapped[List["Scorecard"]] = relationship(
        "Scorecard", back_populates="owner", cascade="all, delete-orphan"
    )
    rocks: Mapped[List["Rock"]] = relationship(
        "Rock", back_populates="owner", cascade="all, delete-orphan"
    )
    todos: Mapped[List["Todo"]] = relationship(
        "Todo", back_populates="assignee", cascade="all, delete-orphan"
    )
    headlines: Mapped[List["Headline"]] = relationship(
        "Headline", back_populates="user", cascade="all, delete-orphan"
    )
    created_issues: Mapped[List["Issue"]] = relationship(
        "Issue", back_populates="created_by_user", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email={self.email})>"
