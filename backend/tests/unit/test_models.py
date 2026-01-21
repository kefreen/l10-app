import pytest
from datetime import date, datetime, timezone

from app.models.organization import Organization
from app.models.team import Team
from app.models.user import User
from app.models.meeting import Meeting, MeetingStatus, SectionType
from app.models.scorecard import Scorecard, ScorecardEntry, ScorecardFrequency
from app.models.rock import Rock, RockStatus
from app.models.issue import Issue, IssuePriority, IssueStatus
from app.models.todo import Todo
from app.models.headline import Headline, HeadlineType


class TestOrganizationModel:
    def test_create_organization(self):
        org = Organization(
            name="Test Org",
            timezone="America/New_York",
            settings_json={"max_teams": 5},
        )
        assert org.name == "Test Org"
        assert org.timezone == "America/New_York"
        assert org.settings_json["max_teams"] == 5

    def test_organization_repr(self):
        org = Organization(id=1, name="Test Org")
        assert "Test Org" in repr(org)


class TestTeamModel:
    def test_create_team(self):
        team = Team(
            organization_id=1,
            name="Leadership Team",
            meeting_day=1,
            meeting_time="09:00",
        )
        assert team.name == "Leadership Team"
        assert team.meeting_day == 1
        assert team.meeting_time == "09:00"


class TestUserModel:
    def test_create_user(self):
        user = User(
            team_id=1,
            email="user@example.com",
            name="John Doe",
            hashed_password="hashed",
            role="member",
        )
        assert user.email == "user@example.com"
        assert user.role == "member"


class TestMeetingModel:
    def test_create_meeting(self):
        meeting = Meeting(
            team_id=1,
            scheduled_at=datetime.now(timezone.utc),
            status=MeetingStatus.SCHEDULED,
        )
        assert meeting.status == MeetingStatus.SCHEDULED
        assert meeting.current_section is None

    def test_meeting_status_enum(self):
        assert MeetingStatus.SCHEDULED.value == "scheduled"
        assert MeetingStatus.IN_PROGRESS.value == "in_progress"
        assert MeetingStatus.COMPLETED.value == "completed"

    def test_section_type_enum(self):
        assert SectionType.SEGUE.value == "segue"
        assert SectionType.IDS.value == "ids"
        assert SectionType.CONCLUDE.value == "conclude"


class TestScorecardModel:
    def test_create_scorecard(self):
        scorecard = Scorecard(
            team_id=1,
            owner_id=1,
            name="Revenue",
            target=100000,
            unit="$",
            frequency=ScorecardFrequency.WEEKLY,
            is_higher_better=True,
        )
        assert scorecard.name == "Revenue"
        assert scorecard.target == 100000
        assert scorecard.is_higher_better is True

    def test_scorecard_entry(self):
        entry = ScorecardEntry(
            scorecard_id=1,
            week_date=date.today(),
            value=95000,
            is_on_track=False,
        )
        assert entry.value == 95000
        assert entry.is_on_track is False


class TestRockModel:
    def test_create_rock(self):
        rock = Rock(
            team_id=1,
            owner_id=1,
            title="Launch new product",
            quarter="Q1 2024",
            due_date=date(2024, 3, 31),
            status=RockStatus.ON_TRACK,
            completion_percentage=50,
        )
        assert rock.title == "Launch new product"
        assert rock.status == RockStatus.ON_TRACK
        assert rock.completion_percentage == 50

    def test_rock_status_enum(self):
        assert RockStatus.ON_TRACK.value == "on_track"
        assert RockStatus.OFF_TRACK.value == "off_track"
        assert RockStatus.COMPLETED.value == "completed"


class TestIssueModel:
    def test_create_issue(self):
        issue = Issue(
            team_id=1,
            created_by=1,
            title="Customer churn increasing",
            priority=IssuePriority.HIGH,
            status=IssueStatus.OPEN,
        )
        assert issue.title == "Customer churn increasing"
        assert issue.priority == IssuePriority.HIGH

    def test_issue_priority_enum(self):
        assert IssuePriority.LOW.value == "low"
        assert IssuePriority.MEDIUM.value == "medium"
        assert IssuePriority.HIGH.value == "high"


class TestTodoModel:
    def test_create_todo(self):
        todo = Todo(
            meeting_id=1,
            assignee_id=1,
            description="Follow up with client",
            due_date=date.today(),
            is_done=False,
        )
        assert todo.description == "Follow up with client"
        assert todo.is_done is False


class TestHeadlineModel:
    def test_create_headline(self):
        headline = Headline(
            meeting_id=1,
            user_id=1,
            type=HeadlineType.GOOD_NEWS,
            content="Won new enterprise client",
        )
        assert headline.type == HeadlineType.GOOD_NEWS
        assert headline.content == "Won new enterprise client"
