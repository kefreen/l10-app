from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.headline import HeadlineType


class HeadlineBase(BaseModel):
    type: HeadlineType = HeadlineType.UPDATE
    content: str


class HeadlineCreate(HeadlineBase):
    user_id: int


class HeadlineRead(HeadlineBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
