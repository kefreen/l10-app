from typing import List

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import AdminUser, CurrentUser, DBSession
from app.core.authorization import check_org_access, get_user_org_id
from app.models.organization import Organization
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationRead,
    OrganizationUpdate,
)

router = APIRouter()


@router.get("/", response_model=List[OrganizationRead])
async def list_organizations(
    db: DBSession,
    current_user: CurrentUser,
    skip: int = 0,
    limit: int = 100,
) -> List[Organization]:
    """List organizations accessible to the current user (own organization only)."""
    user_org_id = get_user_org_id(current_user)

    query = select(Organization).where(Organization.is_active == True)

    if user_org_id:
        query = query.where(Organization.id == user_org_id)

    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.post("/", response_model=OrganizationRead, status_code=status.HTTP_201_CREATED)
async def create_organization(
    db: DBSession,
    current_user: AdminUser,
    org_in: OrganizationCreate,
) -> Organization:
    """Create a new organization (admin only)."""
    org = Organization(**org_in.model_dump())
    db.add(org)
    await db.commit()
    await db.refresh(org)
    return org


@router.get("/{org_id}", response_model=OrganizationRead)
async def get_organization(
    db: DBSession,
    current_user: CurrentUser,
    org_id: int,
) -> Organization:
    """Get organization by ID (must be user's own organization)."""
    check_org_access(current_user, org_id, "access")

    result = await db.execute(
        select(Organization).where(Organization.id == org_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )
    return org


@router.put("/{org_id}", response_model=OrganizationRead)
async def update_organization(
    db: DBSession,
    current_user: AdminUser,
    org_id: int,
    org_in: OrganizationUpdate,
) -> Organization:
    """Update organization (admin only, must be user's own organization)."""
    check_org_access(current_user, org_id, "modify")

    result = await db.execute(
        select(Organization).where(Organization.id == org_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )

    update_data = org_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(org, field, value)

    await db.commit()
    await db.refresh(org)
    return org


@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_organization(
    db: DBSession,
    current_user: AdminUser,
    org_id: int,
) -> None:
    """Delete organization (admin only, must be user's own organization)."""
    check_org_access(current_user, org_id, "delete")

    result = await db.execute(
        select(Organization).where(Organization.id == org_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )

    await db.delete(org)
    await db.commit()
