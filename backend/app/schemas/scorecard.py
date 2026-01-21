from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, field_validator

from app.models.scorecard import ScorecardFrequency


class ScorecardBase(BaseModel):
    name: str
    description: Optional[str] = None
    target: float
    unit: str = ""
    frequency: ScorecardFrequency = ScorecardFrequency.WEEKLY
    is_higher_better: bool = True


class ScorecardCreate(ScorecardBase):
    team_id: int
    owner_id: int


class ScorecardUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    target: Optional[float] = None
    unit: Optional[str] = None
    frequency: Optional[ScorecardFrequency] = None
    is_higher_better: Optional[bool] = None
    is_active: Optional[bool] = None


class ScorecardEntryBase(BaseModel):
    week_date: date
    value: float
    notes: Optional[str] = None


class ScorecardEntryCreate(ScorecardEntryBase):
    pass


class ScorecardEntryRead(ScorecardEntryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    scorecard_id: int
    is_on_track: bool
    created_at: datetime
    updated_at: datetime


class ScorecardRead(ScorecardBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    team_id: int
    owner_id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    entries: List[ScorecardEntryRead] = []


class ScorecardWithHistory(ScorecardRead):
    """Scorecard with historical entries for charting."""
    history: List[ScorecardEntryRead] = []
    trend: Optional[str] = None  # "up", "down", "stable"
    avg_value: Optional[float] = None
