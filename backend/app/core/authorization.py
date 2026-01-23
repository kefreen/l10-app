"""Centralized authorization utilities for organization-scoped access control."""

from typing import Optional

from fastapi import HTTPException, status

from app.models.user import User


def get_user_org_id(user: User) -> Optional[int]:
    """Get the organization_id for a user through their eagerly-loaded team.

    Requires the User.team relationship to be loaded (via selectinload in deps.py).
    """
    if user.team:
        return user.team.organization_id
    return None


def check_org_access(
    current_user: User,
    target_org_id: Optional[int],
    action: str = "access",
) -> None:
    """Validate that a user belongs to the target organization.

    Args:
        current_user: Authenticated user with team relationship loaded.
        target_org_id: The organization ID to check access for.
        action: Verb describing the action (used in error messages).

    Raises:
        HTTPException 403 if user's org doesn't match target_org_id.
    """
    user_org_id = get_user_org_id(current_user)
    if user_org_id and target_org_id and user_org_id != target_org_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Cannot {action} resources outside your organization",
        )
