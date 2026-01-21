from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import func, select, case, and_

from app.api.deps import CurrentUser, DBSession
from app.core.config import settings
from app.models import (
    Meeting,
    MeetingSection,
    Scorecard,
    ScorecardEntry,
    Rock,
    Issue,
    Todo,
    User,
    Team,
    Organization,
)
from app.models.meeting import MeetingStatus
from app.models.rock import RockStatus
from app.models.issue import IssueStatus, IssuePriority

router = APIRouter()

# Track application start time for uptime calculation
APP_START_TIME = datetime.now(timezone.utc)


class SystemHealth(BaseModel):
    status: str
    version: str
    uptime_seconds: int
    database_connected: bool
    timestamp: datetime


class MeetingMetrics(BaseModel):
    total: int
    by_status: Dict[str, int]
    completed_this_week: int
    completed_this_month: int
    avg_rating: Optional[float]
    avg_duration_minutes: Optional[float]


class ScorecardMetrics(BaseModel):
    total: int
    active: int
    on_track: int
    off_track: int
    on_track_percentage: float
    entries_this_week: int


class RockMetrics(BaseModel):
    total: int
    active: int
    by_status: Dict[str, int]
    completion_rate: float
    avg_completion_percentage: float


class IssueMetrics(BaseModel):
    total: int
    by_status: Dict[str, int]
    by_priority: Dict[str, int]
    solved_this_week: int
    avg_resolution_time_days: Optional[float]


class TodoMetrics(BaseModel):
    total: int
    completed: int
    pending: int
    overdue: int
    completion_rate: float
    completed_this_week: int


class UserMetrics(BaseModel):
    total_users: int
    active_users: int
    total_teams: int
    total_organizations: int


class ActivityItem(BaseModel):
    type: str
    description: str
    timestamp: datetime
    entity_id: int


class ObservabilityDashboard(BaseModel):
    system: SystemHealth
    meetings: MeetingMetrics
    scorecards: ScorecardMetrics
    rocks: RockMetrics
    issues: IssueMetrics
    todos: TodoMetrics
    users: UserMetrics
    recent_activity: List[ActivityItem]


@router.get("/health", response_model=SystemHealth)
async def get_system_health(db: DBSession) -> SystemHealth:
    """Get system health status."""
    # Check database connection
    db_connected = True
    try:
        await db.execute(select(func.count()).select_from(User))
    except Exception:
        db_connected = False

    uptime = datetime.now(timezone.utc) - APP_START_TIME

    return SystemHealth(
        status="healthy" if db_connected else "degraded",
        version=settings.APP_VERSION,
        uptime_seconds=int(uptime.total_seconds()),
        database_connected=db_connected,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/metrics/meetings", response_model=MeetingMetrics)
async def get_meeting_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> MeetingMetrics:
    """Get meeting metrics."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    # Total meetings
    total_result = await db.execute(select(func.count()).select_from(Meeting))
    total = total_result.scalar() or 0

    # By status
    status_result = await db.execute(
        select(Meeting.status, func.count())
        .group_by(Meeting.status)
    )
    by_status = {str(status.value): count for status, count in status_result.all()}

    # Completed this week
    week_result = await db.execute(
        select(func.count()).select_from(Meeting).where(
            and_(
                Meeting.status == MeetingStatus.COMPLETED,
                Meeting.ended_at >= week_ago,
            )
        )
    )
    completed_this_week = week_result.scalar() or 0

    # Completed this month
    month_result = await db.execute(
        select(func.count()).select_from(Meeting).where(
            and_(
                Meeting.status == MeetingStatus.COMPLETED,
                Meeting.ended_at >= month_ago,
            )
        )
    )
    completed_this_month = month_result.scalar() or 0

    # Average rating
    rating_result = await db.execute(
        select(func.avg(Meeting.rating_avg)).where(Meeting.rating_avg.isnot(None))
    )
    avg_rating = rating_result.scalar()

    # Average duration (in minutes)
    duration_result = await db.execute(
        select(
            func.avg(
                func.extract('epoch', Meeting.ended_at - Meeting.started_at) / 60
            )
        ).where(
            and_(
                Meeting.started_at.isnot(None),
                Meeting.ended_at.isnot(None),
            )
        )
    )
    avg_duration = duration_result.scalar()

    return MeetingMetrics(
        total=total,
        by_status=by_status,
        completed_this_week=completed_this_week,
        completed_this_month=completed_this_month,
        avg_rating=round(avg_rating, 2) if avg_rating else None,
        avg_duration_minutes=round(avg_duration, 1) if avg_duration else None,
    )


@router.get("/metrics/scorecards", response_model=ScorecardMetrics)
async def get_scorecard_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> ScorecardMetrics:
    """Get scorecard metrics."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)

    # Total scorecards
    total_result = await db.execute(select(func.count()).select_from(Scorecard))
    total = total_result.scalar() or 0

    # Active scorecards
    active_result = await db.execute(
        select(func.count()).select_from(Scorecard).where(Scorecard.is_active == True)
    )
    active = active_result.scalar() or 0

    # Get latest entries for each scorecard to determine on-track status
    # Subquery to get the latest entry per scorecard
    latest_entries_subq = (
        select(
            ScorecardEntry.scorecard_id,
            func.max(ScorecardEntry.week_date).label('max_date')
        )
        .group_by(ScorecardEntry.scorecard_id)
        .subquery()
    )

    on_track_result = await db.execute(
        select(func.count()).select_from(ScorecardEntry).join(
            latest_entries_subq,
            and_(
                ScorecardEntry.scorecard_id == latest_entries_subq.c.scorecard_id,
                ScorecardEntry.week_date == latest_entries_subq.c.max_date,
            )
        ).where(ScorecardEntry.is_on_track == True)
    )
    on_track = on_track_result.scalar() or 0

    off_track_result = await db.execute(
        select(func.count()).select_from(ScorecardEntry).join(
            latest_entries_subq,
            and_(
                ScorecardEntry.scorecard_id == latest_entries_subq.c.scorecard_id,
                ScorecardEntry.week_date == latest_entries_subq.c.max_date,
            )
        ).where(ScorecardEntry.is_on_track == False)
    )
    off_track = off_track_result.scalar() or 0

    # Entries this week
    entries_week_result = await db.execute(
        select(func.count()).select_from(ScorecardEntry).where(
            ScorecardEntry.created_at >= week_ago
        )
    )
    entries_this_week = entries_week_result.scalar() or 0

    total_tracked = on_track + off_track
    on_track_percentage = (on_track / total_tracked * 100) if total_tracked > 0 else 0

    return ScorecardMetrics(
        total=total,
        active=active,
        on_track=on_track,
        off_track=off_track,
        on_track_percentage=round(on_track_percentage, 1),
        entries_this_week=entries_this_week,
    )


@router.get("/metrics/rocks", response_model=RockMetrics)
async def get_rock_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> RockMetrics:
    """Get rock metrics."""
    # Total rocks
    total_result = await db.execute(select(func.count()).select_from(Rock))
    total = total_result.scalar() or 0

    # Active rocks
    active_result = await db.execute(
        select(func.count()).select_from(Rock).where(Rock.is_active == True)
    )
    active = active_result.scalar() or 0

    # By status
    status_result = await db.execute(
        select(Rock.status, func.count())
        .group_by(Rock.status)
    )
    by_status = {str(status.value): count for status, count in status_result.all()}

    # Completion rate (completed / total active or completed)
    completed = by_status.get('completed', 0)
    total_for_rate = active + completed
    completion_rate = (completed / total_for_rate * 100) if total_for_rate > 0 else 0

    # Average completion percentage
    avg_completion_result = await db.execute(
        select(func.avg(Rock.completion_percentage)).where(Rock.is_active == True)
    )
    avg_completion = avg_completion_result.scalar() or 0

    return RockMetrics(
        total=total,
        active=active,
        by_status=by_status,
        completion_rate=round(completion_rate, 1),
        avg_completion_percentage=round(avg_completion, 1),
    )


@router.get("/metrics/issues", response_model=IssueMetrics)
async def get_issue_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> IssueMetrics:
    """Get issue metrics."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)

    # Total issues
    total_result = await db.execute(select(func.count()).select_from(Issue))
    total = total_result.scalar() or 0

    # By status
    status_result = await db.execute(
        select(Issue.status, func.count())
        .group_by(Issue.status)
    )
    by_status = {str(status.value): count for status, count in status_result.all()}

    # By priority
    priority_result = await db.execute(
        select(Issue.priority, func.count())
        .group_by(Issue.priority)
    )
    by_priority = {str(priority.value): count for priority, count in priority_result.all()}

    # Solved this week
    solved_week_result = await db.execute(
        select(func.count()).select_from(Issue).where(
            and_(
                Issue.status == IssueStatus.SOLVED,
                Issue.updated_at >= week_ago,
            )
        )
    )
    solved_this_week = solved_week_result.scalar() or 0

    # Average resolution time (for solved issues)
    resolution_result = await db.execute(
        select(
            func.avg(
                func.extract('epoch', Issue.updated_at - Issue.created_at) / 86400
            )
        ).where(Issue.status == IssueStatus.SOLVED)
    )
    avg_resolution_time = resolution_result.scalar()

    return IssueMetrics(
        total=total,
        by_status=by_status,
        by_priority=by_priority,
        solved_this_week=solved_this_week,
        avg_resolution_time_days=round(avg_resolution_time, 1) if avg_resolution_time else None,
    )


@router.get("/metrics/todos", response_model=TodoMetrics)
async def get_todo_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> TodoMetrics:
    """Get todo metrics."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    today = now.date()

    # Total todos
    total_result = await db.execute(select(func.count()).select_from(Todo))
    total = total_result.scalar() or 0

    # Completed todos
    completed_result = await db.execute(
        select(func.count()).select_from(Todo).where(Todo.is_done == True)
    )
    completed = completed_result.scalar() or 0

    # Pending todos
    pending = total - completed

    # Overdue todos (not done and due_date < today)
    overdue_result = await db.execute(
        select(func.count()).select_from(Todo).where(
            and_(
                Todo.is_done == False,
                Todo.due_date < today,
            )
        )
    )
    overdue = overdue_result.scalar() or 0

    # Completion rate
    completion_rate = (completed / total * 100) if total > 0 else 0

    # Completed this week
    completed_week_result = await db.execute(
        select(func.count()).select_from(Todo).where(
            and_(
                Todo.is_done == True,
                Todo.updated_at >= week_ago,
            )
        )
    )
    completed_this_week = completed_week_result.scalar() or 0

    return TodoMetrics(
        total=total,
        completed=completed,
        pending=pending,
        overdue=overdue,
        completion_rate=round(completion_rate, 1),
        completed_this_week=completed_this_week,
    )


@router.get("/metrics/users", response_model=UserMetrics)
async def get_user_metrics(
    db: DBSession,
    current_user: CurrentUser,
) -> UserMetrics:
    """Get user and organization metrics."""
    # Total users
    users_result = await db.execute(select(func.count()).select_from(User))
    total_users = users_result.scalar() or 0

    # Active users
    active_result = await db.execute(
        select(func.count()).select_from(User).where(User.is_active == True)
    )
    active_users = active_result.scalar() or 0

    # Total teams
    teams_result = await db.execute(select(func.count()).select_from(Team))
    total_teams = teams_result.scalar() or 0

    # Total organizations
    orgs_result = await db.execute(select(func.count()).select_from(Organization))
    total_organizations = orgs_result.scalar() or 0

    return UserMetrics(
        total_users=total_users,
        active_users=active_users,
        total_teams=total_teams,
        total_organizations=total_organizations,
    )


@router.get("/activity", response_model=List[ActivityItem])
async def get_recent_activity(
    db: DBSession,
    current_user: CurrentUser,
    limit: int = 20,
) -> List[ActivityItem]:
    """Get recent activity across all entities."""
    activities: List[ActivityItem] = []

    # Recent meetings
    meetings_result = await db.execute(
        select(Meeting)
        .order_by(Meeting.updated_at.desc())
        .limit(5)
    )
    for meeting in meetings_result.scalars():
        activities.append(ActivityItem(
            type="meeting",
            description=f"Meeting {meeting.status.value}",
            timestamp=meeting.updated_at,
            entity_id=meeting.id,
        ))

    # Recent issues
    issues_result = await db.execute(
        select(Issue)
        .order_by(Issue.updated_at.desc())
        .limit(5)
    )
    for issue in issues_result.scalars():
        activities.append(ActivityItem(
            type="issue",
            description=f"Issue '{issue.title[:30]}...' - {issue.status.value}",
            timestamp=issue.updated_at,
            entity_id=issue.id,
        ))

    # Recent todos
    todos_result = await db.execute(
        select(Todo)
        .order_by(Todo.updated_at.desc())
        .limit(5)
    )
    for todo in todos_result.scalars():
        status = "completed" if todo.is_done else "pending"
        activities.append(ActivityItem(
            type="todo",
            description=f"Todo '{todo.description[:30]}...' - {status}",
            timestamp=todo.updated_at,
            entity_id=todo.id,
        ))

    # Recent rocks
    rocks_result = await db.execute(
        select(Rock)
        .order_by(Rock.updated_at.desc())
        .limit(5)
    )
    for rock in rocks_result.scalars():
        activities.append(ActivityItem(
            type="rock",
            description=f"Rock '{rock.title[:30]}...' - {rock.status.value}",
            timestamp=rock.updated_at,
            entity_id=rock.id,
        ))

    # Sort by timestamp and limit
    activities.sort(key=lambda x: x.timestamp, reverse=True)
    return activities[:limit]


@router.get("/dashboard", response_model=ObservabilityDashboard)
async def get_observability_dashboard(
    db: DBSession,
    current_user: CurrentUser,
) -> ObservabilityDashboard:
    """Get complete observability dashboard data."""
    system = await get_system_health(db)
    meetings = await get_meeting_metrics(db, current_user)
    scorecards = await get_scorecard_metrics(db, current_user)
    rocks = await get_rock_metrics(db, current_user)
    issues = await get_issue_metrics(db, current_user)
    todos = await get_todo_metrics(db, current_user)
    users = await get_user_metrics(db, current_user)
    activity = await get_recent_activity(db, current_user, limit=10)

    return ObservabilityDashboard(
        system=system,
        meetings=meetings,
        scorecards=scorecards,
        rocks=rocks,
        issues=issues,
        todos=todos,
        users=users,
        recent_activity=activity,
    )
