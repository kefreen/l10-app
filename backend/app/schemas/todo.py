from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class TodoBase(BaseModel):
    description: str
    due_date: date


class TodoCreate(TodoBase):
    meeting_id: Optional[int] = None
    assignee_id: int


class TodoUpdate(BaseModel):
    description: Optional[str] = None
    due_date: Optional[date] = None
    assignee_id: Optional[int] = None
    is_done: Optional[bool] = None


class TodoRead(TodoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_id: Optional[int]
    assignee_id: int
    is_done: bool
    completed_at: Optional[date]
    created_at: datetime
    updated_at: datetime


class TodoComplete(BaseModel):
    is_done: bool = True
