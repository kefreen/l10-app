import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import engine
from app.models.organization import Organization
from app.models.team import Team
from app.models.user import User

logger = logging.getLogger(__name__)


async def init_db() -> None:
    """Initialize the database with tables."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created successfully")


async def create_initial_data(db: AsyncSession) -> None:
    """Create initial data for development/testing."""
    # Check if initial data exists
    from sqlalchemy import select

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
