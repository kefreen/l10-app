from fastapi import APIRouter

from app.api.v1.endpoints import (
    agent_configs,
    ai,
    auth,
    headlines,
    issues,
    meetings,
    observability,
    organizations,
    rocks,
    scorecards,
    teams,
    todos,
    users,
)

api_router = APIRouter()

# Authentication
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])

# Core entities
api_router.include_router(organizations.router, prefix="/organizations", tags=["organizations"])
api_router.include_router(teams.router, prefix="/teams", tags=["teams"])
api_router.include_router(users.router, prefix="/users", tags=["users"])

# L10 entities
api_router.include_router(meetings.router, prefix="/meetings", tags=["meetings"])
api_router.include_router(scorecards.router, prefix="/scorecards", tags=["scorecards"])
api_router.include_router(rocks.router, prefix="/rocks", tags=["rocks"])
api_router.include_router(issues.router, prefix="/issues", tags=["issues"])
api_router.include_router(todos.router, prefix="/todos", tags=["todos"])

# Headlines (nested under meetings)
api_router.include_router(headlines.router, tags=["headlines"])

# AI endpoints
api_router.include_router(ai.router, prefix="/ai", tags=["ai"])

# Agent configuration endpoints
api_router.include_router(agent_configs.router, prefix="/agent-configs", tags=["agent-configs"])

# Observability endpoints
api_router.include_router(observability.router, prefix="/observability", tags=["observability"])
