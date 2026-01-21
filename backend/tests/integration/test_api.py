import pytest
from httpx import AsyncClient


class TestHealthCheck:
    @pytest.mark.asyncio
    async def test_health_check(self, client: AsyncClient):
        response = await client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"


class TestAuthEndpoints:
    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient, test_user):
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": "test@example.com", "password": "testpassword"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client: AsyncClient, test_user):
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": "test@example.com", "password": "wrongpassword"},
        )
        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_get_current_user(
        self, client: AsyncClient, test_user, auth_headers
    ):
        response = await client.get("/api/v1/auth/me", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == "test@example.com"


class TestOrganizationEndpoints:
    @pytest.mark.asyncio
    async def test_list_organizations(
        self, client: AsyncClient, test_organization, auth_headers
    ):
        response = await client.get(
            "/api/v1/organizations", headers=auth_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_get_organization(
        self, client: AsyncClient, test_organization, auth_headers
    ):
        response = await client.get(
            f"/api/v1/organizations/{test_organization.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Test Organization"


class TestTeamEndpoints:
    @pytest.mark.asyncio
    async def test_list_teams(
        self, client: AsyncClient, test_team, auth_headers
    ):
        response = await client.get("/api/v1/teams", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_get_team(
        self, client: AsyncClient, test_team, auth_headers
    ):
        response = await client.get(
            f"/api/v1/teams/{test_team.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Test Team"

    @pytest.mark.asyncio
    async def test_get_team_members(
        self, client: AsyncClient, test_team, test_user, auth_headers
    ):
        response = await client.get(
            f"/api/v1/teams/{test_team.id}/members",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1


class TestMeetingEndpoints:
    @pytest.mark.asyncio
    async def test_create_meeting(
        self, client: AsyncClient, test_team, auth_headers
    ):
        response = await client.post(
            "/api/v1/meetings",
            headers=auth_headers,
            json={
                "team_id": test_team.id,
                "scheduled_at": "2024-01-22T09:00:00Z",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["status"] == "scheduled"

    @pytest.mark.asyncio
    async def test_list_meetings(
        self, client: AsyncClient, test_team, auth_headers
    ):
        # First create a meeting
        await client.post(
            "/api/v1/meetings",
            headers=auth_headers,
            json={
                "team_id": test_team.id,
                "scheduled_at": "2024-01-22T09:00:00Z",
            },
        )

        response = await client.get("/api/v1/meetings", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1


class TestScorecardEndpoints:
    @pytest.mark.asyncio
    async def test_create_scorecard(
        self, client: AsyncClient, test_team, test_user, auth_headers
    ):
        response = await client.post(
            "/api/v1/scorecards",
            headers=auth_headers,
            json={
                "team_id": test_team.id,
                "owner_id": test_user.id,
                "name": "Revenue",
                "target": 100000,
                "unit": "$",
                "frequency": "weekly",
                "is_higher_better": True,
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Revenue"


class TestRockEndpoints:
    @pytest.mark.asyncio
    async def test_create_rock(
        self, client: AsyncClient, test_team, test_user, auth_headers
    ):
        response = await client.post(
            "/api/v1/rocks",
            headers=auth_headers,
            json={
                "team_id": test_team.id,
                "owner_id": test_user.id,
                "title": "Launch new product",
                "quarter": "Q1 2024",
                "due_date": "2024-03-31",
                "status": "on_track",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["title"] == "Launch new product"


class TestIssueEndpoints:
    @pytest.mark.asyncio
    async def test_create_issue(
        self, client: AsyncClient, test_team, test_user, auth_headers
    ):
        response = await client.post(
            "/api/v1/issues",
            headers=auth_headers,
            json={
                "team_id": test_team.id,
                "created_by": test_user.id,
                "title": "Customer churn increasing",
                "priority": "high",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["title"] == "Customer churn increasing"


class TestTodoEndpoints:
    @pytest.mark.asyncio
    async def test_create_todo(
        self, client: AsyncClient, test_user, auth_headers
    ):
        response = await client.post(
            "/api/v1/todos",
            headers=auth_headers,
            json={
                "assignee_id": test_user.id,
                "description": "Follow up with client",
                "due_date": "2024-01-29",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["description"] == "Follow up with client"

    @pytest.mark.asyncio
    async def test_complete_todo(
        self, client: AsyncClient, test_user, auth_headers
    ):
        # First create a todo
        create_response = await client.post(
            "/api/v1/todos",
            headers=auth_headers,
            json={
                "assignee_id": test_user.id,
                "description": "Test todo",
                "due_date": "2024-01-29",
            },
        )
        todo_id = create_response.json()["id"]

        # Then complete it
        response = await client.put(
            f"/api/v1/todos/{todo_id}/complete",
            headers=auth_headers,
            json={"is_done": True},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_done"] is True
