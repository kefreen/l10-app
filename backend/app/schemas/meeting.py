from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict

from app.models.meeting import MeetingStatus, SectionType


class MeetingBase(BaseModel):
    scheduled_at: datetime
    settings_json: Dict[str, Any] = {}


class MeetingCreate(MeetingBase):
    team_id: int


class MeetingUpdate(BaseModel):
    scheduled_at: Optional[datetime] = None
    status: Optional[MeetingStatus] = None
    current_section: Optional[SectionType] = None
    rating_avg: Optional[float] = None
    notes_ai: Optional[str] = None
    settings_json: Optional[Dict[str, Any]] = None


class MeetingSectionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_id: int
    section_type: SectionType
    started_at: Optional[datetime]
    ended_at: Optional[datetime]
    duration_minutes: int
    notes: Optional[str]
    data_json: Dict[str, Any]
    created_at: datetime
    updated_at: datetime


class MeetingRead(MeetingBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    team_id: int
    started_at: Optional[datetime]
    ended_at: Optional[datetime]
    status: MeetingStatus
    current_section: Optional[SectionType]
    rating_avg: Optional[float]
    notes_ai: Optional[str]
    created_at: datetime
    updated_at: datetime
    sections: List[MeetingSectionRead] = []


class MeetingStartResponse(BaseModel):
    meeting: MeetingRead
    message: str = "Meeting started successfully"


class MeetingNextSectionResponse(BaseModel):
    meeting: MeetingRead
    previous_section: Optional[SectionType]
    current_section: SectionType
    message: str
