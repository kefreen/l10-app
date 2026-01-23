import asyncio
import logging
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from langchain_core.messages import HumanMessage, SystemMessage

from app.core.config import settings

if TYPE_CHECKING:
    from app.models.agent_config import AgentConfig

logger = logging.getLogger(__name__)

LLM_REQUEST_TIMEOUT = 60  # seconds


class AIServiceUnavailableError(Exception):
    """Raised when AI service is not configured or unavailable."""
    pass


def create_chat_model(
    provider: str,
    model: str,
    temperature: float = 0.7,
    max_tokens: int = 1024,
    timeout: int = LLM_REQUEST_TIMEOUT,
):
    """Factory function to create a LangChain chat model based on provider."""
    if provider == "anthropic":
        if not settings.ANTHROPIC_API_KEY:
            return None
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            api_key=settings.ANTHROPIC_API_KEY,
            timeout=float(timeout),
            max_retries=2,
        )
    elif provider == "openai":
        if not settings.OPENAI_API_KEY:
            return None
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            api_key=settings.OPENAI_API_KEY,
            timeout=float(timeout),
            max_retries=2,
        )
    elif provider == "gemini":
        if not settings.GOOGLE_API_KEY:
            return None
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model=model,
            temperature=temperature,
            max_output_tokens=max_tokens,
            google_api_key=settings.GOOGLE_API_KEY,
            timeout=float(timeout),
        )
    else:
        logger.warning(f"Unknown provider: {provider}")
        return None


# Global storage for observability data
class AgentObservability:
    """Track agent test results and metrics."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.test_results: List[Dict[str, Any]] = []
            cls._instance.max_results = 100
        return cls._instance

    def record_test(
        self,
        agent_type: str,
        provider: str,
        success: bool,
        response_time_ms: float,
        input_tokens: Optional[int] = None,
        output_tokens: Optional[int] = None,
        error_message: Optional[str] = None,
        response_preview: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Record a test result."""
        result = {
            "id": len(self.test_results) + 1,
            "timestamp": datetime.utcnow().isoformat(),
            "agent_type": agent_type,
            "provider": provider,
            "success": success,
            "response_time_ms": round(response_time_ms, 2),
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "error_message": error_message,
            "response_preview": response_preview[:200] if response_preview else None,
        }
        self.test_results.append(result)

        # Keep only the last N results
        if len(self.test_results) > self.max_results:
            self.test_results = self.test_results[-self.max_results:]

        return result

    def get_results(self, limit: int = 20, agent_type: Optional[str] = None) -> List[Dict[str, Any]]:
        """Get recent test results."""
        results = self.test_results
        if agent_type:
            results = [r for r in results if r["agent_type"] == agent_type]
        return list(reversed(results[-limit:]))

    def get_stats(self) -> Dict[str, Any]:
        """Get aggregate statistics."""
        if not self.test_results:
            return {
                "total_tests": 0,
                "success_rate": 0,
                "avg_response_time_ms": 0,
                "tests_by_provider": {},
                "tests_by_agent": {},
            }

        total = len(self.test_results)
        successful = sum(1 for r in self.test_results if r["success"])
        avg_time = sum(r["response_time_ms"] for r in self.test_results) / total

        by_provider: Dict[str, Dict[str, int]] = {}
        by_agent: Dict[str, Dict[str, int]] = {}

        for r in self.test_results:
            prov = r["provider"]
            agent = r["agent_type"]

            if prov not in by_provider:
                by_provider[prov] = {"total": 0, "success": 0}
            by_provider[prov]["total"] += 1
            if r["success"]:
                by_provider[prov]["success"] += 1

            if agent not in by_agent:
                by_agent[agent] = {"total": 0, "success": 0}
            by_agent[agent]["total"] += 1
            if r["success"]:
                by_agent[agent]["success"] += 1

        return {
            "total_tests": total,
            "success_rate": round(successful / total * 100, 1),
            "avg_response_time_ms": round(avg_time, 2),
            "tests_by_provider": by_provider,
            "tests_by_agent": by_agent,
        }

    def clear(self) -> None:
        """Clear all test results."""
        self.test_results = []


# Singleton instance
observability = AgentObservability()


class BaseAgent(ABC):
    """Base class for AI agents using LangChain."""

    def __init__(
        self,
        provider: Optional[str] = None,
        config: Optional["AgentConfig"] = None,
    ) -> None:
        if config:
            self.provider = config.provider
            self._model_name = config.model
            self._temperature = config.temperature
            self._max_tokens = config.max_tokens
            self._config_system_prompt: Optional[str] = config.system_prompt
        else:
            self.provider = provider or settings.DEFAULT_AI_PROVIDER
            self._model_name = self._default_model()
            self._temperature = 0.7
            self._max_tokens = 1024
            self._config_system_prompt = None

        self.llm = create_chat_model(
            provider=self.provider,
            model=self._model_name,
            temperature=self._temperature,
            max_tokens=self._max_tokens,
        )

    def _default_model(self) -> str:
        """Return the default model name for the current provider."""
        if self.provider == "anthropic":
            return "claude-3-5-sonnet-20241022"
        elif self.provider == "gemini":
            return "gemini-1.5-pro"
        return "gpt-4-turbo-preview"

    @property
    def is_available(self) -> bool:
        """Check if the AI service is available."""
        return self.llm is not None

    @classmethod
    def check_availability(cls, provider: Optional[str] = None) -> Dict[str, Any]:
        """Check the availability status of the AI service."""
        prov = provider or settings.DEFAULT_AI_PROVIDER
        has_anthropic = bool(settings.ANTHROPIC_API_KEY)
        has_openai = bool(settings.OPENAI_API_KEY)
        has_gemini = bool(settings.GOOGLE_API_KEY)

        providers_status = {
            "anthropic": has_anthropic,
            "openai": has_openai,
            "gemini": has_gemini,
        }

        is_available = providers_status.get(prov, False)

        return {
            "configured_provider": prov,
            "anthropic_available": has_anthropic,
            "openai_available": has_openai,
            "gemini_available": has_gemini,
            "is_available": is_available,
            "available_providers": [p for p, available in providers_status.items() if available],
            "message": "AI service is ready" if is_available
                       else f"No API key configured for provider: {prov}. Set the corresponding API key environment variable.",
        }

    @property
    @abstractmethod
    def system_prompt(self) -> str:
        """Return the default system prompt for this agent."""
        pass

    @property
    def effective_system_prompt(self) -> str:
        """Return the DB-overridden system prompt, or the class default."""
        if self._config_system_prompt:
            return self._config_system_prompt
        return self.system_prompt

    @property
    def model(self) -> str:
        """Return the model being used."""
        return self._model_name

    async def generate_response(
        self,
        user_message: str,
        context: Optional[Dict[str, Any]] = None,
        max_tokens: int = 1024,
    ) -> str:
        """Generate a response from the AI model using LangChain."""
        if not self.llm:
            return "AI service not configured. Please check API keys."

        # Build context into message if provided
        full_message = user_message
        if context:
            context_str = "\n".join(f"- {k}: {v}" for k, v in context.items())
            full_message = f"Context:\n{context_str}\n\nRequest: {user_message}"

        try:
            messages = [
                SystemMessage(content=self.effective_system_prompt),
                HumanMessage(content=full_message),
            ]
            response = await asyncio.wait_for(
                self.llm.ainvoke(messages),
                timeout=LLM_REQUEST_TIMEOUT,
            )
            return response.content

        except asyncio.TimeoutError:
            logger.error(
                f"AI request timed out after {LLM_REQUEST_TIMEOUT}s: "
                f"provider={self.provider}, model={self._model_name}"
            )
            return "AI service request timed out. Please try again."

        except Exception as e:
            error_str = str(e).lower()
            logger.error(
                f"Error generating AI response: {e} "
                f"[provider={self.provider}, model={self._model_name}]"
            )

            # Return sanitized error messages
            if "api key" in error_str or "authentication" in error_str or "unauthorized" in error_str:
                return "AI service authentication failed. Please contact an administrator."
            elif "rate limit" in error_str or "rate_limit" in error_str:
                return "AI service rate limit exceeded. Please try again in a moment."
            elif "quota" in error_str:
                return "AI service quota exceeded. Please contact an administrator."
            else:
                return f"Error generating response ({type(e).__name__}). Please try again."

    async def generate_structured_response(
        self,
        user_message: str,
        context: Optional[Dict[str, Any]] = None,
        response_format: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Generate a structured JSON response."""
        format_instruction = ""
        if response_format:
            format_instruction = f"\n\nRespond in JSON format with this structure: {response_format}"

        response = await self.generate_response(
            user_message + format_instruction,
            context,
        )

        # Try to parse as JSON
        import json

        try:
            # Extract JSON from response if wrapped in markdown
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0]
            elif "```" in response:
                response = response.split("```")[1].split("```")[0]
            return json.loads(response.strip())
        except json.JSONDecodeError:
            return {"raw_response": response}
