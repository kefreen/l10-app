from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from app.api.deps import AdminUser, CurrentUser, DBSession
from app.db.init_db import DEFAULT_AGENT_CONFIGS
from app.models.agent_config import AgentConfig

router = APIRouter()

VALID_AGENT_TYPES = {"facilitator", "notes", "analytics", "followup"}

VALID_MODELS = {
    "anthropic": [
        "claude-3-5-sonnet-20241022",
        "claude-3-opus-20240229",
        "claude-3-haiku-20240307",
    ],
    "openai": ["gpt-4-turbo-preview", "gpt-4o", "gpt-4o-mini", "gpt-3.5-turbo"],
    "gemini": ["gemini-1.5-pro", "gemini-1.5-flash", "gemini-pro"],
}


def _validate_agent_type(agent_type: str) -> str:
    """Validate agent_type is in the allowed set."""
    if agent_type not in VALID_AGENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid agent type '{agent_type}'. Must be one of: {', '.join(sorted(VALID_AGENT_TYPES))}",
        )
    return agent_type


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
    system_prompt: Optional[str] = Field(None, min_length=10, max_length=10000)
    provider: Optional[str] = Field(None, pattern=r"^(anthropic|openai|gemini)$")
    model: Optional[str] = Field(None, max_length=100)
    temperature: Optional[float] = Field(None, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(None, ge=100, le=16000)
    is_active: Optional[bool] = None

    @field_validator("system_prompt")
    @classmethod
    def validate_system_prompt(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v

        dangerous_patterns = [
            "ignore previous instructions",
            "ignore all previous",
            "disregard all",
            "forget your instructions",
            "you are now",
            "new instructions:",
            "override:",
            "system prompt:",
        ]

        v_lower = v.lower()
        for pattern in dangerous_patterns:
            if pattern in v_lower:
                raise ValueError(
                    f"System prompt contains a disallowed pattern: '{pattern}'"
                )

        if v.count("\n") > 200:
            raise ValueError("System prompt has too many line breaks (max 200)")

        return v

    @field_validator("model")
    @classmethod
    def validate_model(cls, v: Optional[str], info) -> Optional[str]:
        if v is None:
            return v

        provider = info.data.get("provider")
        if provider and provider in VALID_MODELS:
            if v not in VALID_MODELS[provider]:
                raise ValueError(
                    f"Invalid model '{v}' for provider '{provider}'. "
                    f"Valid models: {', '.join(VALID_MODELS[provider])}"
                )

        return v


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
    _validate_agent_type(agent_type)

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
    current_user: AdminUser,
    agent_type: str,
    update_data: AgentConfigUpdate,
) -> Dict[str, Any]:
    """Update an agent configuration. Requires admin role."""
    _validate_agent_type(agent_type)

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
    current_user: AdminUser,
    agent_type: str,
) -> Dict[str, Any]:
    """Reset an agent configuration to its default values. Requires admin role."""
    _validate_agent_type(agent_type)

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
