from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, field_validator

from app.models.rock import RockStatus


class RockBase(BaseModel):
    title: str
    description: Optional[str] = None
    quarter: str
    due_date: date
    status: RockStatus = RockStatus.ON_TRACK
    completion_percentage: int = 0

    @field_validator("quarter")
    @classmethod
    def validate_quarter(cls, v: str) -> str:
        # Expected format: "Q1 2024", "Q2 2024", etc.
        parts = v.split()
        if len(parts) != 2:
            raise ValueError("quarter must be in format 'Q1 2024'")
        if parts[0] not in ["Q1", "Q2", "Q3", "Q4"]:
            raise ValueError("quarter must start with Q1, Q2, Q3, or Q4")
        try:
            int(parts[1])
        except ValueError:
            raise ValueError("quarter must include a valid year")
        return v

    @field_validator("completion_percentage")
    @classmethod
    def validate_completion(cls, v: int) -> int:
        if not 0 <= v <= 100:
            raise ValueError("completion_percentage must be between 0 and 100")
        return v


class RockCreate(RockBase):
    team_id: int
    owner_id: int


class RockUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    quarter: Optional[str] = None
    due_date: Optional[date] = None
    status: Optional[RockStatus] = None
    completion_percentage: Optional[int] = None
    is_active: Optional[bool] = None


class RockRead(RockBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    team_id: int
    owner_id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class RockStatusUpdate(BaseModel):
    status: RockStatus
    completion_percentage: Optional[int] = None
