from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from app.models.issue import IssuePriority, IssueStatus


class IssueBase(BaseModel):
    title: str
    description: Optional[str] = None
    priority: IssuePriority = IssuePriority.MEDIUM


class IssueCreate(IssueBase):
    team_id: int
    created_by: int


class IssueUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[IssuePriority] = None
    status: Optional[IssueStatus] = None
    rank: Optional[int] = None
    resolution: Optional[str] = None


class IssueRead(IssueBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    team_id: int
    created_by: int
    status: IssueStatus
    rank: int
    resolution: Optional[str]
    created_at: datetime
    updated_at: datetime


class IssuePrioritize(BaseModel):
    priority: IssuePriority
    rank: Optional[int] = None


class IssueSolve(BaseModel):
    resolution: str
