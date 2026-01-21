from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, field_validator


class TeamBase(BaseModel):
    name: str
    meeting_day: int = 1  # 0=Sunday, 1=Monday, etc.
    meeting_time: str = "09:00"

    @field_validator("meeting_day")
    @classmethod
    def validate_meeting_day(cls, v: int) -> int:
        if not 0 <= v <= 6:
            raise ValueError("meeting_day must be between 0 (Sunday) and 6 (Saturday)")
        return v

    @field_validator("meeting_time")
    @classmethod
    def validate_meeting_time(cls, v: str) -> str:
        try:
            hours, minutes = v.split(":")
            if not (0 <= int(hours) <= 23 and 0 <= int(minutes) <= 59):
                raise ValueError
        except Exception:
            raise ValueError("meeting_time must be in HH:MM format")
        return v


class TeamCreate(TeamBase):
    organization_id: int


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    meeting_day: Optional[int] = None
    meeting_time: Optional[str] = None
    is_active: Optional[bool] = None


class TeamRead(TeamBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
