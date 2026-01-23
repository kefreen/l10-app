import time
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DBSession
from app.agents.analytics_agent import AnalyticsAgent
from app.agents.base_agent import BaseAgent, observability
from app.agents.facilitator_agent import FacilitatorAgent
from app.agents.followup_agent import FollowupAgent
from app.agents.notes_agent import NotesAgent
from app.models.agent_config import AgentConfig
from app.models.meeting import Meeting
from app.models.scorecard import Scorecard, ScorecardEntry
from app.models.rock import Rock
from app.models.issue import Issue

router = APIRouter()


AGENT_CLASSES = {
    "facilitator": FacilitatorAgent,
    "notes": NotesAgent,
    "analytics": AnalyticsAgent,
    "followup": FollowupAgent,
}


class _RateLimiter:
    """Simple in-memory rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._requests: Dict[int, List[datetime]] = defaultdict(list)

    def is_allowed(self, user_id: int) -> Tuple[bool, int]:
        now = datetime.utcnow()
        cutoff = now - timedelta(seconds=self.window_seconds)
        self._requests[user_id] = [
            ts for ts in self._requests[user_id] if ts > cutoff
        ]
        remaining = self.max_requests - len(self._requests[user_id])
        if remaining <= 0:
            return False, 0
        self._requests[user_id].append(now)
        return True, remaining - 1


# 10 test requests per user per 5 minutes
_test_rate_limiter = _RateLimiter(max_requests=10, window_seconds=300)


async def _get_agent_with_config(
    db: AsyncSession,
    agent_type: str,
    provider_override: Optional[str] = None,
):
    """Load AgentConfig from DB and instantiate the appropriate agent."""
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.agent_type == agent_type)
    )
    config = result.scalar_one_or_none()

    agent_cls = AGENT_CLASSES.get(agent_type)
    if not agent_cls:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown agent type: {agent_type}",
        )

    if config and not provider_override:
        return agent_cls(config=config)
    elif provider_override:
        return agent_cls(provider=provider_override)
    else:
        return agent_cls()


def _check_ai_availability() -> None:
    """Check if AI service is available and raise HTTPException if not."""
    availability = BaseAgent.check_availability()
    if not availability["is_available"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "AI service not configured",
                "message": availability["message"],
                "configured_provider": availability["configured_provider"],
            },
        )


@router.get("/status")
async def get_ai_status(
    current_user: CurrentUser,
) -> Dict[str, Any]:
    """Get the status of the AI service configuration."""
    return BaseAgent.check_availability()


class AnalyzeMetricsRequest(BaseModel):
    team_id: int = Field(..., gt=0)
    weeks: int = Field(13, ge=1, le=52)


class SuggestIssuesRequest(BaseModel):
    team_id: int = Field(..., gt=0)


class IDSGuidanceRequest(BaseModel):
    issue_title: str = Field(..., min_length=1, max_length=200)
    issue_description: str = Field(..., min_length=1, max_length=2000)
    phase: str = Field(..., pattern=r"^(identify|discuss|solve)$")


@router.post("/analyze-metrics")
async def analyze_metrics(
    db: DBSession,
    current_user: CurrentUser,
    request: AnalyzeMetricsRequest,
) -> Dict[str, Any]:
    """Analyze scorecard trends and provide insights."""
    _check_ai_availability()

    # Get scorecards with entries
    result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.team_id == request.team_id, Scorecard.is_active == True)
    )
    scorecards = result.scalars().all()

    if not scorecards:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No scorecards found for this team",
        )

    # Prepare data for analysis
    scorecard_data = []
    for sc in scorecards:
        entries = sorted(sc.entries, key=lambda e: e.week_date, reverse=True)[
            : request.weeks
        ]
        scorecard_data.append(
            {
                "name": sc.name,
                "target": sc.target,
                "unit": sc.unit,
                "is_higher_better": sc.is_higher_better,
                "entries": [
                    {"date": str(e.week_date), "value": e.value, "on_track": e.is_on_track}
                    for e in entries
                ],
            }
        )

    analytics = await _get_agent_with_config(db, "analytics")
    analysis = await analytics.analyze_scorecards(scorecard_data, request.weeks)

    return {
        "team_id": request.team_id,
        "weeks_analyzed": request.weeks,
        "analysis": analysis,
    }


@router.post("/suggest-issues")
async def suggest_issues(
    db: DBSession,
    current_user: CurrentUser,
    request: SuggestIssuesRequest,
) -> Dict[str, Any]:
    """Suggest issues based on team data analysis."""
    _check_ai_availability()

    # Get scorecards
    scorecard_result = await db.execute(
        select(Scorecard)
        .options(selectinload(Scorecard.entries))
        .where(Scorecard.team_id == request.team_id, Scorecard.is_active == True)
    )
    scorecards = scorecard_result.scalars().all()

    # Get rocks
    rock_result = await db.execute(
        select(Rock).where(Rock.team_id == request.team_id, Rock.is_active == True)
    )
    rocks = rock_result.scalars().all()

    # Get recent issues
    issue_result = await db.execute(
        select(Issue)
        .where(Issue.team_id == request.team_id)
        .order_by(Issue.created_at.desc())
        .limit(20)
    )
    issues = issue_result.scalars().all()

    # Prepare data
    scorecard_data = [
        {
            "name": sc.name,
            "target": sc.target,
            "recent_on_track": sum(1 for e in sc.entries[:4] if e.is_on_track),
        }
        for sc in scorecards
    ]

    rock_data = [
        {
            "title": r.title,
            "status": r.status.value,
            "completion": r.completion_percentage,
        }
        for r in rocks
    ]

    # Note: Using empty todo data since we'd need to query it separately
    todo_data: List[Dict[str, Any]] = []

    analytics = await _get_agent_with_config(db, "analytics")
    suggestions = await analytics.suggest_issues(scorecard_data, rock_data, todo_data)

    return {
        "team_id": request.team_id,
        "suggested_issues": suggestions,
    }


@router.get("/meeting-summary/{meeting_id}")
async def get_meeting_summary(
    db: DBSession,
    current_user: CurrentUser,
    meeting_id: int,
) -> Dict[str, Any]:
    """Get AI-generated meeting summary."""
    _check_ai_availability()

    result = await db.execute(
        select(Meeting)
        .options(
            selectinload(Meeting.sections),
            selectinload(Meeting.headlines),
            selectinload(Meeting.todos),
        )
        .where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()

    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    # Prepare meeting data
    meeting_data = {
        "date": str(meeting.scheduled_at),
        "team_name": "Team",  # Would need to join with team
        "attendees": [],  # Would need to track attendees
        "duration_minutes": 90,
        "rating": meeting.rating_avg,
        "sections": {
            s.section_type.value: {
                "duration": s.duration_minutes,
                "notes": s.notes,
                "data": s.data_json,
            }
            for s in meeting.sections
        },
        "headlines": [
            {"type": h.type.value, "content": h.content} for h in meeting.headlines
        ],
        "todos": [
            {"description": t.description, "due_date": str(t.due_date), "done": t.is_done}
            for t in meeting.todos
        ],
    }

    notes_agent = await _get_agent_with_config(db, "notes")
    summary = await notes_agent.generate_meeting_summary(meeting_data)

    # Save to meeting if not already set
    if not meeting.notes_ai:
        meeting.notes_ai = summary
        await db.commit()

    return {
        "meeting_id": meeting_id,
        "summary": summary,
        "generated_at": meeting.updated_at.isoformat(),
    }


@router.post("/ids-guidance")
async def get_ids_guidance(
    db: DBSession,
    current_user: CurrentUser,
    request: IDSGuidanceRequest,
) -> Dict[str, str]:
    """Get AI guidance for IDS process."""
    _check_ai_availability()

    facilitator = await _get_agent_with_config(db, "facilitator")
    guidance = await facilitator.guide_ids_process(
        request.issue_title,
        request.issue_description,
        request.phase,
    )

    return {
        "phase": request.phase,
        "guidance": guidance,
    }


@router.get("/section-intro/{section}")
async def get_section_intro(
    db: DBSession,
    current_user: CurrentUser,
    section: str,
) -> Dict[str, str]:
    """Get AI introduction for a meeting section."""
    _check_ai_availability()

    from app.models.meeting import SectionType

    try:
        section_type = SectionType(section)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid section: {section}",
        )

    facilitator = await _get_agent_with_config(db, "facilitator")
    intro = await facilitator.get_section_intro(section_type)

    return {
        "section": section,
        "introduction": intro,
    }


# ============================================================================
# Agent Testing & Observability Endpoints
# ============================================================================


class TestAgentRequest(BaseModel):
    agent_type: str = Field(..., pattern=r"^(facilitator|notes|analytics|followup)$")
    provider: Optional[str] = Field(None, pattern=r"^(anthropic|openai|gemini)$")


class TestAgentResponse(BaseModel):
    success: bool
    agent_type: str
    provider: str
    response_time_ms: float
    response_preview: Optional[str] = None
    error_message: Optional[str] = None
    test_id: int


@router.post("/test-agent", response_model=TestAgentResponse)
async def test_agent(
    db: DBSession,
    current_user: CurrentUser,
    request: TestAgentRequest,
) -> Dict[str, Any]:
    """Test an AI agent and record observability data. Rate limited: 10/5min per user."""
    # Rate limit check
    allowed, remaining = _test_rate_limiter.is_allowed(current_user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Maximum 10 agent tests per 5 minutes.",
        )

    start_time = time.time()
    provider = request.provider
    agent_type = request.agent_type

    # Check provider availability if specified
    if provider:
        availability = BaseAgent.check_availability(provider)
        if not availability["is_available"]:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "error": f"Provider '{provider}' not available",
                    "message": availability["message"],
                },
            )
    else:
        # Use default provider
        availability = BaseAgent.check_availability()
        provider = availability["configured_provider"]
        if not availability["is_available"]:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=availability["message"],
            )

    try:
        response_text = ""
        agent = await _get_agent_with_config(db, agent_type, provider_override=provider)

        if agent_type == "facilitator":
            response_text = await agent.guide_ids_process(
                "Test Issue",
                "This is a test issue for validating the facilitator agent.",
                "identify",
            )

        elif agent_type == "notes":
            test_meeting_data = {
                "date": "2024-01-15",
                "team_name": "Test Team",
                "attendees": ["Alice", "Bob"],
                "duration_minutes": 90,
                "rating": 8.5,
                "sections": {},
                "headlines": [],
                "todos": [],
            }
            response_text = await agent.generate_meeting_summary(test_meeting_data)

        elif agent_type == "analytics":
            test_scorecard_data = [
                {
                    "name": "Weekly Sales",
                    "target": 100,
                    "unit": "units",
                    "is_higher_better": True,
                    "entries": [
                        {"date": "2024-01-08", "value": 95, "on_track": False},
                        {"date": "2024-01-15", "value": 102, "on_track": True},
                    ],
                }
            ]
            result = await agent.analyze_scorecards(test_scorecard_data, 4)
            response_text = str(result)

        elif agent_type == "followup":
            response_text = await agent.generate_response(
                "Generate a test weekly summary for a team with 3 pending to-dos and 1 at-risk rock.",
            )

        elapsed_ms = (time.time() - start_time) * 1000

        # Record success in observability
        result = observability.record_test(
            agent_type=agent_type,
            provider=provider,
            success=True,
            response_time_ms=elapsed_ms,
            response_preview=response_text,
        )

        return {
            "success": True,
            "agent_type": agent_type,
            "provider": provider,
            "response_time_ms": elapsed_ms,
            "response_preview": response_text[:200] if response_text else None,
            "error_message": None,
            "test_id": result["id"],
        }

    except Exception as e:
        elapsed_ms = (time.time() - start_time) * 1000
        error_msg = str(e)

        # Record failure in observability
        result = observability.record_test(
            agent_type=agent_type,
            provider=provider,
            success=False,
            response_time_ms=elapsed_ms,
            error_message=error_msg,
        )

        return {
            "success": False,
            "agent_type": agent_type,
            "provider": provider,
            "response_time_ms": elapsed_ms,
            "response_preview": None,
            "error_message": error_msg,
            "test_id": result["id"],
        }


@router.get("/observability/results")
async def get_observability_results(
    current_user: CurrentUser,
    limit: int = Query(default=20, ge=1, le=100),
    agent_type: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Get recent agent test results for observability."""
    results = observability.get_results(limit=limit, agent_type=agent_type)
    return {
        "results": results,
        "count": len(results),
    }


@router.get("/observability/stats")
async def get_observability_stats(
    current_user: CurrentUser,
) -> Dict[str, Any]:
    """Get aggregate statistics for agent tests."""
    return observability.get_stats()


@router.delete("/observability/clear")
async def clear_observability(
    current_user: CurrentUser,
) -> Dict[str, str]:
    """Clear all observability test results."""
    observability.clear()
    return {"message": "Observability data cleared successfully"}


@router.get("/providers")
async def get_available_providers(
    current_user: CurrentUser,
) -> Dict[str, Any]:
    """Get list of available AI providers."""
    availability = BaseAgent.check_availability()
    return {
        "default_provider": availability["configured_provider"],
        "available_providers": availability["available_providers"],
        "providers": {
            "anthropic": {
                "available": availability["anthropic_available"],
                "model": "claude-3-5-sonnet-20241022",
                "description": "Anthropic Claude - Advanced reasoning and analysis",
            },
            "openai": {
                "available": availability["openai_available"],
                "model": "gpt-4-turbo-preview",
                "description": "OpenAI GPT-4 - Versatile language model",
            },
            "gemini": {
                "available": availability["gemini_available"],
                "model": "gemini-1.5-pro",
                "description": "Google Gemini - Multimodal capabilities",
            },
        },
    }
