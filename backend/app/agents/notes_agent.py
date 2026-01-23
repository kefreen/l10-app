from datetime import datetime
from typing import Any, Dict, List, Optional, TYPE_CHECKING

from app.agents.base_agent import BaseAgent

if TYPE_CHECKING:
    from app.models.agent_config import AgentConfig


class NotesAgent(BaseAgent):
    """AI agent that generates meeting notes and summaries."""

    def __init__(
        self,
        provider: Optional[str] = None,
        config: Optional["AgentConfig"] = None,
    ) -> None:
        super().__init__(provider=provider, config=config)

    @property
    def system_prompt(self) -> str:
        return """You are an expert meeting note-taker for L10 meetings (EOS methodology).

Your role is to:
1. Capture key decisions and action items
2. Summarize discussions concisely
3. Note any issues that need follow-up
4. Create clear, organized meeting minutes
5. Extract to-dos with owners and due dates

Format notes in a clear, scannable structure using:
- Bullet points for lists
- Bold for action items and owners
- Clear sections for each part of the meeting

Be concise but thorough. Focus on outcomes over process."""

    async def generate_meeting_summary(
        self,
        meeting_data: Dict[str, Any],
    ) -> str:
        """Generate a complete meeting summary."""
        context = {
            "meeting_date": meeting_data.get("date", datetime.now().isoformat()),
            "team": meeting_data.get("team_name", "Team"),
            "attendees": ", ".join(meeting_data.get("attendees", [])),
            "duration_minutes": meeting_data.get("duration_minutes", 90),
        }

        sections_data = meeting_data.get("sections", {})
        sections_str = "\n".join(
            f"- {section}: {data}" for section, data in sections_data.items()
        )

        return await self.generate_response(
            f"""Generate a comprehensive L10 meeting summary based on this data:

{sections_str}

Include:
1. Quick overview (2-3 sentences)
2. Key metrics (scorecards off-track)
3. Rock status updates
4. Headlines shared
5. To-do completion rate and new to-dos
6. Issues discussed and resolutions
7. Action items with owners
8. Meeting rating average

Format as clean markdown.""",
            context,
        )

    async def summarize_section(
        self,
        section_type: str,
        section_data: Dict[str, Any],
    ) -> str:
        """Generate a summary for a specific section."""
        return await self.generate_response(
            f"Summarize this {section_type} section data concisely:\n{section_data}\n\n"
            "Focus on key outcomes and any items needing follow-up. Keep it under 100 words.",
        )

    async def extract_action_items(
        self,
        discussion_text: str,
    ) -> List[Dict[str, Any]]:
        """Extract action items from discussion text."""
        response = await self.generate_structured_response(
            f"Extract all action items from this discussion:\n\n{discussion_text}\n\n"
            "For each action item, identify: description, assignee (if mentioned), due date (if mentioned).",
            response_format={
                "action_items": [
                    {
                        "description": "string",
                        "assignee": "string or null",
                        "due_date": "string or null",
                    }
                ]
            },
        )
        return response.get("action_items", [])

    async def generate_ids_notes(
        self,
        issue_title: str,
        identify_discussion: str,
        discuss_discussion: str,
        solution: str,
        owner: str,
        due_date: Optional[str],
    ) -> str:
        """Generate notes for an IDS discussion."""
        context = {
            "issue": issue_title,
            "identify": identify_discussion,
            "discuss": discuss_discussion,
            "solution": solution,
            "owner": owner,
            "due_date": due_date or "Not specified",
        }

        return await self.generate_response(
            "Generate concise notes for this IDS (Identify, Discuss, Solve) discussion. "
            "Include: the root cause identified, key discussion points, final solution, "
            "and action item with owner. Keep it structured and under 150 words.",
            context,
        )

    async def generate_email_summary(
        self,
        meeting_data: Dict[str, Any],
    ) -> str:
        """Generate an email-friendly meeting summary."""
        full_summary = await self.generate_meeting_summary(meeting_data)

        return await self.generate_response(
            f"Convert this meeting summary into a brief email format:\n\n{full_summary}\n\n"
            "Include a clear subject line suggestion. Keep the body concise (under 200 words). "
            "Highlight action items clearly.",
        )

    async def compare_meetings(
        self,
        current_meeting: Dict[str, Any],
        previous_meeting: Dict[str, Any],
    ) -> str:
        """Compare current meeting to previous for trends."""
        context = {
            "current": str(current_meeting),
            "previous": str(previous_meeting),
        }

        return await self.generate_response(
            "Compare these two L10 meetings and identify:\n"
            "1. Improvement trends\n"
            "2. Recurring issues\n"
            "3. To-do completion changes\n"
            "4. Rating changes\n"
            "Keep the analysis brief and actionable.",
            context,
        )
