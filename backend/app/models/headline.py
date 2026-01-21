import enum
from typing import TYPE_CHECKING

from sqlalchemy import Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.meeting import Meeting
    from app.models.user import User


class HeadlineType(str, enum.Enum):
    GOOD_NEWS = "good_news"
    BAD_NEWS = "bad_news"
    UPDATE = "update"
    FYI = "fyi"


class Headline(Base):
    __tablename__ = "headlines"

    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[HeadlineType] = mapped_column(
        Enum(HeadlineType), default=HeadlineType.UPDATE
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # Relationships
    meeting: Mapped["Meeting"] = relationship("Meeting", back_populates="headlines")
    user: Mapped["User"] = relationship("User", back_populates="headlines")

    def __repr__(self) -> str:
        return f"<Headline(id={self.id}, type={self.type})>"
