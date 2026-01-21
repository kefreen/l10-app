from datetime import date
from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.models.todo import Todo
from app.schemas.todo import TodoComplete, TodoCreate, TodoRead, TodoUpdate

router = APIRouter()


@router.get("/", response_model=List[TodoRead])
async def list_todos(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: Optional[int] = None,
    assignee_id: Optional[int] = None,
    is_done: Optional[bool] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Todo]:
    """List todos, optionally filtered by meeting, assignee, or completion status."""
    query = select(Todo)
    if meeting_id:
        query = query.where(Todo.meeting_id == meeting_id)
    if assignee_id:
        query = query.where(Todo.assignee_id == assignee_id)
    if is_done is not None:
        query = query.where(Todo.is_done == is_done)
    query = query.order_by(Todo.due_date).offset(skip).limit(limit)

    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=TodoRead, status_code=status.HTTP_201_CREATED)
async def create_todo(
    db: DBSession,
    current_user: CurrentUser,
    todo_in: TodoCreate,
) -> Todo:
    """Create a new todo."""
    todo = Todo(**todo_in.model_dump())
    db.add(todo)
    await db.commit()
    await db.refresh(todo)
    return todo


@router.get("/{todo_id}", response_model=TodoRead)
async def get_todo(
    db: DBSession,
    current_user: CurrentUser,
    todo_id: int,
) -> Todo:
    """Get todo by ID."""
    result = await db.execute(select(Todo).where(Todo.id == todo_id))
    todo = result.scalar_one_or_none()
    if not todo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )
    return todo


@router.put("/{todo_id}", response_model=TodoRead)
async def update_todo(
    db: DBSession,
    current_user: CurrentUser,
    todo_id: int,
    todo_in: TodoUpdate,
) -> Todo:
    """Update todo."""
    result = await db.execute(select(Todo).where(Todo.id == todo_id))
    todo = result.scalar_one_or_none()
    if not todo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )

    update_data = todo_in.model_dump(exclude_unset=True)

    # Track completion date
    if update_data.get("is_done") and not todo.is_done:
        update_data["completed_at"] = date.today()
    elif update_data.get("is_done") is False:
        update_data["completed_at"] = None

    for field, value in update_data.items():
        setattr(todo, field, value)

    await db.commit()
    await db.refresh(todo)
    return todo


@router.delete("/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_todo(
    db: DBSession,
    current_user: CurrentUser,
    todo_id: int,
) -> None:
    """Delete todo."""
    result = await db.execute(select(Todo).where(Todo.id == todo_id))
    todo = result.scalar_one_or_none()
    if not todo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )

    await db.delete(todo)
    await db.commit()


@router.put("/{todo_id}/complete", response_model=TodoRead)
async def complete_todo(
    db: DBSession,
    current_user: CurrentUser,
    todo_id: int,
    complete_in: Optional[TodoComplete] = None,
) -> Todo:
    """Mark todo as complete or incomplete. Defaults to complete (is_done=True)."""
    result = await db.execute(select(Todo).where(Todo.id == todo_id))
    todo = result.scalar_one_or_none()
    if not todo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found",
        )

    is_done = complete_in.is_done if complete_in else True
    todo.is_done = is_done
    if is_done:
        todo.completed_at = date.today()
    else:
        todo.completed_at = None

    await db.commit()
    await db.refresh(todo)
    return todo
