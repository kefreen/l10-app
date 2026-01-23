import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import engine, AsyncSessionLocal
from app.models.agent_config import AgentConfig
from app.models.organization import Organization
from app.models.team import Team
from app.models.user import User

logger = logging.getLogger(__name__)


DEFAULT_AGENT_CONFIGS = [
    {
        "agent_type": "facilitator",
        "display_name": "Facilitator Agent",
        "description": "Guides meetings, manages timing, and helps with the IDS process.",
        "system_prompt": """You are an expert L10 meeting facilitator trained in the Entrepreneurial Operating System (EOS) methodology.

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
Speak in a friendly but professional tone.""",
        "provider": "anthropic",
        "model": "claude-3-5-sonnet-20241022",
        "temperature": 0.7,
        "max_tokens": 1024,
    },
    {
        "agent_type": "notes",
        "display_name": "Notes Agent",
        "description": "Generates meeting summaries and extracts action items automatically.",
        "system_prompt": """You are an expert meeting note-taker for L10 meetings (EOS methodology).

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

Be concise but thorough. Focus on outcomes over process.""",
        "provider": "anthropic",
        "model": "claude-3-5-sonnet-20241022",
        "temperature": 0.5,
        "max_tokens": 2048,
    },
    {
        "agent_type": "analytics",
        "display_name": "Analytics Agent",
        "description": "Analyzes scorecard trends and provides data-driven insights.",
        "system_prompt": """You are a data analyst specializing in L10 meetings and EOS metrics.

Your role is to:
1. Analyze scorecard trends and identify patterns
2. Detect issues that repeatedly go unresolved
3. Identify teams/individuals who may need support
4. Suggest process improvements based on data
5. Predict potential problems before they occur

Provide actionable insights, not just observations.
Use data to support your recommendations.
Be direct and specific in your analysis.""",
        "provider": "anthropic",
        "model": "claude-3-5-sonnet-20241022",
        "temperature": 0.3,
        "max_tokens": 2048,
    },
    {
        "agent_type": "followup",
        "display_name": "Follow-up Agent",
        "description": "Handles follow-ups, reminders, and priority suggestions.",
        "system_prompt": """You are a helpful assistant that manages follow-ups for L10 meetings.

Your role is to:
1. Send timely reminders for pending to-dos
2. Alert about rocks that are at risk
3. Notify before upcoming meetings
4. Summarize outstanding items
5. Suggest priorities for the week

Be helpful but not annoying. Send reminders at appropriate times.
Keep messages brief and actionable.
Focus on items that need attention.""",
        "provider": "anthropic",
        "model": "claude-3-5-sonnet-20241022",
        "temperature": 0.7,
        "max_tokens": 1024,
    },
]


async def init_db() -> None:
    """Initialize the database with tables."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created successfully")


async def create_initial_data(db: AsyncSession) -> None:
    """Create initial data for development/testing."""
    # Check if initial data exists
    result = await db.execute(select(Organization).limit(1))
    if result.scalar_one_or_none():
        logger.info("Initial data already exists, skipping")
        return

    # Create demo organization
    org = Organization(
        name="Demo Organization",
        timezone="America/New_York",
        settings_json={"max_teams": 10, "features": ["ai_notes", "analytics"]},
    )
    db.add(org)
    await db.flush()

    # Create demo team
    team = Team(
        organization_id=org.id,
        name="Leadership Team",
        meeting_day=1,  # Monday
        meeting_time="09:00",
    )
    db.add(team)
    await db.flush()

    # Create demo admin user
    admin_user = User(
        team_id=team.id,
        email="admin@demo.com",
        name="Admin User",
        hashed_password=get_password_hash("admin123"),
        role="admin",
        is_active=True,
    )
    db.add(admin_user)

    # Create demo regular user
    regular_user = User(
        team_id=team.id,
        email="user@demo.com",
        name="Regular User",
        hashed_password=get_password_hash("user123"),
        role="member",
        is_active=True,
    )
    db.add(regular_user)

    await db.commit()
    logger.info("Initial demo data created successfully")


async def seed_agent_configs() -> None:
    """Seed default agent configurations if none exist.

    Handles concurrent startup gracefully using per-record IntegrityError handling.
    """
    from sqlalchemy.exc import IntegrityError

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(AgentConfig).limit(1))
        if result.scalar_one_or_none():
            logger.info("Agent configs already exist, skipping seed")
            return

        seeded_count = 0
        for config_data in DEFAULT_AGENT_CONFIGS:
            try:
                config = AgentConfig(**config_data)
                db.add(config)
                await db.flush()
                seeded_count += 1
            except IntegrityError:
                await db.rollback()
                logger.debug(
                    f"Agent config '{config_data['agent_type']}' already exists, skipping"
                )

        if seeded_count > 0:
            await db.commit()
            logger.info(f"Seeded {seeded_count} default agent configs")
        else:
            logger.info("All agent configs already present")
