from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from app.agents.base_agent import BaseAgent

if TYPE_CHECKING:
    from app.models.agent_config import AgentConfig


class FollowupAgent(BaseAgent):
    """AI agent that handles follow-ups and reminders."""

    def __init__(
        self,
        provider: Optional[str] = None,
        config: Optional["AgentConfig"] = None,
    ) -> None:
        super().__init__(provider=provider, config=config)

    @property
    def system_prompt(self) -> str:
        return """You are a helpful assistant that manages follow-ups for L10 meetings.

Your role is to:
1. Send timely reminders for pending to-dos
2. Alert about rocks that are at risk
3. Notify before upcoming meetings
4. Summarize outstanding items
5. Suggest priorities for the week

Be helpful but not annoying. Send reminders at appropriate times.
Keep messages brief and actionable.
Focus on items that need attention."""

    async def generate_todo_reminder(
        self,
        todo: Dict[str, Any],
        days_until_due: int,
    ) -> str:
        """Generate a reminder message for a pending to-do."""
        context = {
            "description": todo.get("description"),
            "due_date": todo.get("due_date"),
            "days_remaining": days_until_due,
            "assignee": todo.get("assignee_name"),
        }

        urgency = "urgent" if days_until_due <= 1 else "friendly"

        return await self.generate_response(
            f"Generate a {urgency} reminder for this to-do item. "
            "Keep it under 50 words and be specific about what's needed.",
            context,
        )

    async def generate_rock_alert(
        self,
        rock: Dict[str, Any],
        weeks_remaining: int,
    ) -> str:
        """Generate an alert for an at-risk rock."""
        context = {
            "title": rock.get("title"),
            "status": rock.get("status"),
            "completion_percentage": rock.get("completion_percentage"),
            "due_date": rock.get("due_date"),
            "weeks_remaining": weeks_remaining,
            "owner": rock.get("owner_name"),
        }

        return await self.generate_response(
            "Generate an alert message for this at-risk rock. "
            "Be specific about the concern and suggest next steps. "
            "Keep it under 75 words.",
            context,
        )

    async def generate_meeting_reminder(
        self,
        meeting: Dict[str, Any],
        hours_until: int,
    ) -> str:
        """Generate a meeting reminder."""
        context = {
            "scheduled_at": meeting.get("scheduled_at"),
            "team_name": meeting.get("team_name"),
            "hours_until": hours_until,
        }

        return await self.generate_response(
            "Generate a meeting reminder. Include:\n"
            "- Time until meeting\n"
            "- Suggestion to prepare scorecard numbers\n"
            "- Reminder to update rock status\n"
            "Keep it under 75 words.",
            context,
        )

    async def generate_weekly_digest(
        self,
        user_data: Dict[str, Any],
    ) -> str:
        """Generate a weekly digest of pending items."""
        context = {
            "pending_todos": user_data.get("pending_todos", []),
            "rocks": user_data.get("rocks", []),
            "upcoming_meetings": user_data.get("upcoming_meetings", []),
            "overdue_items": user_data.get("overdue_items", []),
        }

        return await self.generate_response(
            "Generate a weekly digest email for this user. Include:\n"
            "1. Greeting\n"
            "2. Overdue items (if any) - highlight these\n"
            "3. To-dos due this week\n"
            "4. Rock status updates needed\n"
            "5. Upcoming meetings\n"
            "6. Encouraging closing\n\n"
            "Format as a clean email. Keep it scannable.",
            context,
        )

    async def prioritize_week(
        self,
        todos: List[Dict[str, Any]],
        rocks: List[Dict[str, Any]],
        issues: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Suggest priorities for the week based on pending items."""
        context = {
            "todos": str(todos),
            "rocks": str(rocks),
            "issues": str(issues),
        }

        response = await self.generate_structured_response(
            "Based on the pending to-dos, rocks, and issues, "
            "suggest the top 5 priorities for this week.\n\n"
            "For each priority:\n"
            "- State what needs to be done\n"
            "- Explain why it's a priority\n"
            "- Suggest when to tackle it",
            context,
            response_format={
                "priorities": [
                    {
                        "action": "string",
                        "reason": "string",
                        "suggested_day": "string",
                        "source": "todo|rock|issue",
                    }
                ]
            },
        )
        return response.get("priorities", [])

    async def check_escalations(
        self,
        overdue_todos: List[Dict[str, Any]],
        off_track_rocks: List[Dict[str, Any]],
        stale_issues: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Identify items that may need escalation."""
        context = {
            "overdue_todos": str(overdue_todos),
            "off_track_rocks": str(off_track_rocks),
            "stale_issues": str(stale_issues),
        }

        response = await self.generate_structured_response(
            "Review these items and identify which should be escalated. "
            "Consider:\n"
            "- How overdue is the item?\n"
            "- What's the impact of delay?\n"
            "- Has the owner been reminded already?\n\n"
            "For each escalation, explain why and suggest the action.",
            context,
            response_format={
                "escalations": [
                    {
                        "item_type": "todo|rock|issue",
                        "item_description": "string",
                        "reason": "string",
                        "suggested_action": "string",
                        "escalate_to": "string",
                    }
                ]
            },
        )
        return response.get("escalations", [])

    async def generate_pre_meeting_summary(
        self,
        meeting_data: Dict[str, Any],
        last_meeting_data: Optional[Dict[str, Any]],
    ) -> str:
        """Generate a summary to review before the meeting."""
        context = {
            "upcoming_meeting": str(meeting_data),
            "last_meeting": str(last_meeting_data) if last_meeting_data else "No previous meeting data",
        }

        return await self.generate_response(
            "Generate a pre-meeting summary that includes:\n"
            "1. Quick recap of last meeting's action items\n"
            "2. Scorecards that need attention\n"
            "3. Rocks to update\n"
            "4. Issues to potentially discuss\n"
            "5. Suggested preparation steps\n\n"
            "Format as a brief, scannable document.",
            context,
        )
