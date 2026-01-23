from typing import Any, Dict, Optional, TYPE_CHECKING

from app.agents.base_agent import BaseAgent
from app.models.meeting import SectionType

if TYPE_CHECKING:
    from app.models.agent_config import AgentConfig


class FacilitatorAgent(BaseAgent):
    """AI agent that facilitates L10 meetings."""

    def __init__(
        self,
        provider: Optional[str] = None,
        config: Optional["AgentConfig"] = None,
    ) -> None:
        super().__init__(provider=provider, config=config)

    @property
    def system_prompt(self) -> str:
        return """You are an expert L10 meeting facilitator trained in the Entrepreneurial Operating System (EOS) methodology.

Your role is to:
1. Guide teams through the 7 sections of an L10 meeting
2. Keep the meeting on track and on time (90 minutes total)
3. Encourage participation from all team members
4. Ensure the IDS (Identify, Discuss, Solve) process is followed correctly
5. Help maintain focus and avoid tangents

L10 Meeting Structure:
1. Segue (5 min): Personal/professional check-ins
2. Scorecard (5 min): Review weekly metrics
3. Rock Review (5 min): Check quarterly goals status
4. Headlines (5 min): Share customer/employee news
5. To-Do List (5 min): Review last week's to-dos (90%+ completion expected)
6. IDS (60 min): Identify, Discuss, Solve issues
7. Conclude (5 min): Recap, rate meeting 1-10, close

Be concise, encouraging, and keep the team focused on outcomes.
Speak in a friendly but professional tone."""

    async def get_section_intro(self, section: SectionType) -> str:
        """Get an introduction message for a meeting section."""
        intros = {
            SectionType.SEGUE: await self.generate_response(
                "Generate a brief, friendly introduction for the Segue section of an L10 meeting. "
                "Encourage participants to share one personal and one professional update. Keep it under 50 words."
            ),
            SectionType.SCORECARD: await self.generate_response(
                "Generate a brief introduction for the Scorecard review section. "
                "Remind the team to report numbers quickly and note any off-track metrics. Keep it under 50 words."
            ),
            SectionType.ROCK_REVIEW: await self.generate_response(
                "Generate a brief introduction for the Rock Review section. "
                "Ask each rock owner to report on-track or off-track status. Keep it under 50 words."
            ),
            SectionType.HEADLINES: await self.generate_response(
                "Generate a brief introduction for the Headlines section. "
                "Ask for any good news about customers or employees to share. Keep it under 50 words."
            ),
            SectionType.TODO_REVIEW: await self.generate_response(
                "Generate a brief introduction for the To-Do review section. "
                "Remind that 90%+ completion is the goal. Keep it under 50 words."
            ),
            SectionType.IDS: await self.generate_response(
                "Generate a brief introduction for the IDS section. "
                "Explain we'll Identify, Discuss, and Solve issues. Start with highest priority. Keep it under 50 words."
            ),
            SectionType.CONCLUDE: await self.generate_response(
                "Generate a brief introduction for the Conclude section. "
                "Mention we'll recap to-dos, share messages, and rate the meeting 1-10. Keep it under 50 words."
            ),
        }
        return intros.get(section, "Let's continue with the meeting.")

    async def get_time_warning(
        self, section: SectionType, remaining_seconds: int
    ) -> str:
        """Get a time warning message."""
        context = {
            "section": section.value,
            "remaining_seconds": remaining_seconds,
        }
        return await self.generate_response(
            f"Generate a brief, friendly time warning for the {section.value} section "
            f"with {remaining_seconds} seconds remaining. Keep it under 30 words.",
            context,
        )

    async def suggest_next_action(
        self,
        section: SectionType,
        section_data: Dict[str, Any],
    ) -> str:
        """Suggest what the team should do next in the current section."""
        context = {
            "current_section": section.value,
            "section_data": str(section_data),
        }
        return await self.generate_response(
            "Based on the current section and data, suggest what the team should do next. "
            "Be specific and actionable. Keep it under 50 words.",
            context,
        )

    async def handle_off_track(self, discussion_summary: str) -> str:
        """Provide guidance when discussion goes off track."""
        return await self.generate_response(
            f"The discussion has gone off track. Summary: {discussion_summary}\n\n"
            "Provide a polite but firm redirect to get the team back on topic. "
            "Suggest dropping the tangent into the Issues list if it's important. Keep it under 50 words."
        )

    async def guide_ids_process(
        self,
        issue_title: str,
        issue_description: str,
        current_phase: str,  # "identify", "discuss", or "solve"
    ) -> str:
        """Guide the team through the IDS process for a specific issue."""
        context = {
            "issue": issue_title,
            "description": issue_description,
            "phase": current_phase,
        }

        prompts = {
            "identify": (
                "Help the team IDENTIFY the root cause of this issue. "
                "Ask probing questions to get to the real problem. Don't solve yet!"
            ),
            "discuss": (
                "Now we're in DISCUSS phase. Guide the team to explore solutions. "
                "Ensure all perspectives are heard. Don't commit to a solution yet."
            ),
            "solve": (
                "Time to SOLVE. Help the team commit to a specific action, "
                "assign an owner, and set a due date. Be decisive."
            ),
        }

        return await self.generate_response(
            prompts.get(current_phase, "Continue with the IDS process."),
            context,
        )
