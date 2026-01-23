from typing import Any, Dict, List, Optional, TYPE_CHECKING

from app.agents.base_agent import BaseAgent

if TYPE_CHECKING:
    from app.models.agent_config import AgentConfig


class AnalyticsAgent(BaseAgent):
    """AI agent that analyzes meeting data and provides insights."""

    def __init__(
        self,
        provider: Optional[str] = None,
        config: Optional["AgentConfig"] = None,
    ) -> None:
        super().__init__(provider=provider, config=config)

    @property
    def system_prompt(self) -> str:
        return """You are a data analyst specializing in L10 meetings and EOS metrics.

Your role is to:
1. Analyze scorecard trends and identify patterns
2. Detect issues that repeatedly go unresolved
3. Identify teams/individuals who may need support
4. Suggest process improvements based on data
5. Predict potential problems before they occur

Provide actionable insights, not just observations.
Use data to support your recommendations.
Be direct and specific in your analysis."""

    async def analyze_scorecards(
        self,
        scorecard_data: List[Dict[str, Any]],
        weeks: int = 13,
    ) -> Dict[str, Any]:
        """Analyze scorecard trends over time."""
        return await self.generate_structured_response(
            f"Analyze these {weeks} weeks of scorecard data and provide insights:\n\n"
            f"{scorecard_data}\n\n"
            "Identify:\n"
            "1. Consistently off-track metrics\n"
            "2. Improving trends\n"
            "3. Declining trends\n"
            "4. Metrics needing attention\n"
            "5. Recommended actions",
            response_format={
                "off_track_metrics": ["list of metric names"],
                "improving_trends": ["list of metric names"],
                "declining_trends": ["list of metric names"],
                "needs_attention": ["list with reasons"],
                "recommendations": ["list of specific actions"],
            },
        )

    async def analyze_rocks(
        self,
        rock_data: List[Dict[str, Any]],
        quarter: str,
    ) -> Dict[str, Any]:
        """Analyze rock completion and status."""
        return await self.generate_structured_response(
            f"Analyze rock status for {quarter}:\n\n{rock_data}\n\n"
            "Provide:\n"
            "1. Completion rate prediction\n"
            "2. At-risk rocks\n"
            "3. Team member workload analysis\n"
            "4. Recommendations for improvement",
            response_format={
                "predicted_completion_rate": "percentage",
                "at_risk_rocks": [{"rock": "string", "reason": "string"}],
                "workload_analysis": [{"person": "string", "status": "string"}],
                "recommendations": ["list of actions"],
            },
        )

    async def analyze_issues(
        self,
        issue_data: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Analyze issue patterns and resolution rates."""
        return await self.generate_structured_response(
            f"Analyze these issues from L10 meetings:\n\n{issue_data}\n\n"
            "Identify:\n"
            "1. Recurring issue themes\n"
            "2. Average resolution time\n"
            "3. Issues that keep coming back\n"
            "4. Root cause patterns\n"
            "5. Systemic recommendations",
            response_format={
                "recurring_themes": ["list of themes"],
                "avg_resolution_days": "number",
                "unresolved_issues": ["list of issues"],
                "root_cause_patterns": ["list of patterns"],
                "systemic_recommendations": ["list of actions"],
            },
        )

    async def analyze_todos(
        self,
        todo_data: List[Dict[str, Any]],
        weeks: int = 4,
    ) -> Dict[str, Any]:
        """Analyze to-do completion patterns."""
        return await self.generate_structured_response(
            f"Analyze to-do completion over {weeks} weeks:\n\n{todo_data}\n\n"
            "Provide:\n"
            "1. Completion rate by week\n"
            "2. Team members with low completion\n"
            "3. Types of to-dos that often miss deadlines\n"
            "4. Recommendations for improvement",
            response_format={
                "weekly_completion_rates": [{"week": "string", "rate": "percentage"}],
                "low_performers": [{"person": "string", "rate": "percentage"}],
                "problematic_todo_types": ["list"],
                "recommendations": ["list of actions"],
            },
        )

    async def suggest_issues(
        self,
        scorecard_data: List[Dict[str, Any]],
        rock_data: List[Dict[str, Any]],
        todo_data: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Suggest new issues based on data analysis."""
        context = {
            "scorecards": str(scorecard_data),
            "rocks": str(rock_data),
            "todos": str(todo_data),
        }

        response = await self.generate_structured_response(
            "Based on the scorecard, rock, and to-do data, suggest issues "
            "that the team should discuss in their next L10 meeting.\n\n"
            "For each suggested issue:\n"
            "- Provide a clear title\n"
            "- Explain why it's important\n"
            "- Suggest a priority level",
            context,
            response_format={
                "suggested_issues": [
                    {
                        "title": "string",
                        "description": "string",
                        "priority": "high|medium|low",
                        "reason": "string",
                    }
                ]
            },
        )
        return response.get("suggested_issues", [])

    async def generate_weekly_report(
        self,
        team_data: Dict[str, Any],
    ) -> str:
        """Generate a weekly team performance report."""
        return await self.generate_response(
            f"Generate a weekly performance report for this team data:\n\n{team_data}\n\n"
            "Include:\n"
            "1. Executive summary (3 sentences)\n"
            "2. Key wins this week\n"
            "3. Areas of concern\n"
            "4. Metrics snapshot\n"
            "5. Priorities for next week\n\n"
            "Format as a clear, professional report."
        )

    async def predict_quarter_outcomes(
        self,
        historical_data: Dict[str, Any],
        current_quarter_data: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Predict quarter-end outcomes based on current trajectory."""
        context = {
            "historical": str(historical_data),
            "current": str(current_quarter_data),
        }

        return await self.generate_structured_response(
            "Based on historical performance and current quarter data, "
            "predict quarter-end outcomes:\n\n"
            "1. Rock completion likelihood\n"
            "2. Scorecard trends by quarter end\n"
            "3. Risks to watch\n"
            "4. Opportunities to capitalize on",
            context,
            response_format={
                "rock_completion_prediction": "percentage",
                "scorecard_predictions": [
                    {"metric": "string", "predicted_trend": "string"}
                ],
                "risks": ["list of risks"],
                "opportunities": ["list of opportunities"],
            },
        )
