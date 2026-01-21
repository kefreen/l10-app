from typing import List, Optional

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.models.issue import Issue, IssuePriority, IssueStatus
from app.schemas.issue import (
    IssueCreate,
    IssuePrioritize,
    IssueRead,
    IssueSolve,
    IssueUpdate,
)

router = APIRouter()


@router.get("/", response_model=List[IssueRead])
async def list_issues(
    db: DBSession,
    current_user: CurrentUser,
    team_id: Optional[int] = None,
    status_filter: Optional[IssueStatus] = None,
    priority: Optional[IssuePriority] = None,
    skip: int = 0,
    limit: int = 100,
) -> List[Issue]:
    """List issues, optionally filtered by team, status, or priority."""
    query = select(Issue)
    if team_id:
        query = query.where(Issue.team_id == team_id)
    if status_filter:
        query = query.where(Issue.status == status_filter)
    if priority:
        query = query.where(Issue.priority == priority)
    query = query.order_by(Issue.rank.desc(), Issue.priority.desc()).offset(skip).limit(limit)

    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=IssueRead, status_code=status.HTTP_201_CREATED)
async def create_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_in: IssueCreate,
) -> Issue:
    """Create a new issue."""
    issue = Issue(**issue_in.model_dump())
    db.add(issue)
    await db.commit()
    await db.refresh(issue)
    return issue


@router.get("/{issue_id}", response_model=IssueRead)
async def get_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_id: int,
) -> Issue:
    """Get issue by ID."""
    result = await db.execute(select(Issue).where(Issue.id == issue_id))
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )
    return issue


@router.put("/{issue_id}", response_model=IssueRead)
async def update_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_id: int,
    issue_in: IssueUpdate,
) -> Issue:
    """Update issue."""
    result = await db.execute(select(Issue).where(Issue.id == issue_id))
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )

    update_data = issue_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(issue, field, value)

    await db.commit()
    await db.refresh(issue)
    return issue


@router.delete("/{issue_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_id: int,
) -> None:
    """Delete issue."""
    result = await db.execute(select(Issue).where(Issue.id == issue_id))
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )

    await db.delete(issue)
    await db.commit()


@router.put("/{issue_id}/prioritize", response_model=IssueRead)
async def prioritize_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_id: int,
    prioritize_in: IssuePrioritize,
) -> Issue:
    """Change issue priority and/or rank."""
    result = await db.execute(select(Issue).where(Issue.id == issue_id))
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )

    issue.priority = prioritize_in.priority
    if prioritize_in.rank is not None:
        issue.rank = prioritize_in.rank

    await db.commit()
    await db.refresh(issue)
    return issue


@router.post("/{issue_id}/solve", response_model=IssueRead)
async def solve_issue(
    db: DBSession,
    current_user: CurrentUser,
    issue_id: int,
    solve_in: IssueSolve,
) -> Issue:
    """Mark issue as solved with resolution."""
    result = await db.execute(select(Issue).where(Issue.id == issue_id))
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Issue not found",
        )

    issue.status = IssueStatus.SOLVED
    issue.resolution = solve_in.resolution

    await db.commit()
    await db.refresh(issue)
    return issue
