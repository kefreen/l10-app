from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.db.init_db import DEFAULT_AGENT_CONFIGS
from app.models.agent_config import AgentConfig

router = APIRouter()


class AgentConfigResponse(BaseModel):
    id: int
    agent_type: str
    display_name: str
    description: str
    system_prompt: str
    provider: str
    model: str
    temperature: float
    max_tokens: int
    is_active: bool
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class AgentConfigUpdate(BaseModel):
    system_prompt: Optional[str] = None
    provider: Optional[str] = Field(None, pattern=r"^(anthropic|openai|gemini)$")
    model: Optional[str] = None
    temperature: Optional[float] = Field(None, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(None, ge=100, le=16000)
    is_active: Optional[bool] = None


def _config_to_response(config: AgentConfig) -> Dict[str, Any]:
    return {
        "id": config.id,
        "agent_type": config.agent_type,
        "display_name": config.display_name,
        "description": config.description,
        "system_prompt": config.system_prompt,
        "provider": config.provider,
        "model": config.model,
        "temperature": config.temperature,
        "max_tokens": config.max_tokens,
        "is_active": config.is_active,
        "created_at": config.created_at.isoformat(),
        "updated_at": config.updated_at.isoformat(),
    }


@router.get("/", response_model=List[AgentConfigResponse])
async def list_agent_configs(
    db: DBSession,
    current_user: CurrentUser,
) -> List[Dict[str, Any]]:
    """List all agent configurations."""
    result = await db.execute(select(AgentConfig).order_by(AgentConfig.agent_type))
    configs = result.scalars().all()
    return [_config_to_response(c) for c in configs]


@router.get("/{agent_type}", response_model=AgentConfigResponse)
async def get_agent_config(
    db: DBSession,
    current_user: CurrentUser,
    agent_type: str,
) -> Dict[str, Any]:
    """Get a specific agent configuration."""
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.agent_type == agent_type)
    )
    config = result.scalar_one_or_none()

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Agent config '{agent_type}' not found",
        )

    return _config_to_response(config)


@router.put("/{agent_type}", response_model=AgentConfigResponse)
async def update_agent_config(
    db: DBSession,
    current_user: CurrentUser,
    agent_type: str,
    update_data: AgentConfigUpdate,
) -> Dict[str, Any]:
    """Update an agent configuration."""
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.agent_type == agent_type)
    )
    config = result.scalar_one_or_none()

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Agent config '{agent_type}' not found",
        )

    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(config, field, value)

    await db.commit()
    await db.refresh(config)

    return _config_to_response(config)


@router.post("/reset/{agent_type}", response_model=AgentConfigResponse)
async def reset_agent_config(
    db: DBSession,
    current_user: CurrentUser,
    agent_type: str,
) -> Dict[str, Any]:
    """Reset an agent configuration to its default values."""
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.agent_type == agent_type)
    )
    config = result.scalar_one_or_none()

    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Agent config '{agent_type}' not found",
        )

    # Find the default config for this agent type
    default = next(
        (d for d in DEFAULT_AGENT_CONFIGS if d["agent_type"] == agent_type),
        None,
    )

    if not default:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No default config found for '{agent_type}'",
        )

    config.system_prompt = default["system_prompt"]
    config.provider = default["provider"]
    config.model = default["model"]
    config.temperature = default["temperature"]
    config.max_tokens = default["max_tokens"]
    config.is_active = True

    await db.commit()
    await db.refresh(config)

    return _config_to_response(config)
