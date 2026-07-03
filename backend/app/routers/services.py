from __future__ import annotations

import csv
import io
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Service
from app.schemas import CV_DRCI_CODES, ScopeEditRequest, ServiceOut

router = APIRouter(prefix="/api/services", tags=["services"])

DbDep = Depends(get_db)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _track_from_drci(drci: str | None) -> str:
    if not drci:
        return "SRM"
    return "CV" if drci.strip().upper() in CV_DRCI_CODES else "SRM"


async def _get_service_or_404(service_id: int, db: AsyncSession) -> Service:
    result = await db.execute(select(Service).where(Service.id == service_id))
    service = result.scalar_one_or_none()
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Service {service_id} not found",
        )
    return service


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@router.get("/export/csv", response_class=StreamingResponse, summary="Export all services as CSV")
async def export_services_csv(db: AsyncSession = DbDep):
    """
    Stream a CSV file containing all services.

    The route must be defined before /{service_id} so that FastAPI does not
    attempt to interpret 'export' as a service_id integer.
    """
    result = await db.execute(select(Service).order_by(Service.name))
    services: list[Service] = list(result.scalars().all())

    output = io.StringIO()
    writer = csv.writer(output)

    # Header row — same columns as the prototype table
    writer.writerow(
        [
            "BSN",
            "Service Name",
            "Area",
            "DRCI",
            "Track",
            "Status",
            "Orchestration",
            "DRRO",
            "AIOps",
            "Priority",
            "CV",
            "Owner",
            "Manager",
            "SME",
            "Transition Contact",
            "Automation Scope",
            "Orchestration Scope",
            "Comment",
            "Created At",
            "Updated At",
        ]
    )

    for svc in services:
        track = _track_from_drci(svc.drci)
        # Compute automation/orchestration scope inline (avoid importing from schemas
        # to keep this router self-contained with respect to business logic)
        _AUTOMATION_MAP = {
            "HWP": "Full Automation",
            "10D": "Full Automation",
            "02W": "Partial Automation",
            "03W": "Partial Automation",
            "4+W": "Manual",
            "04+W": "Manual",
            "2W": "Partial Automation",
            "3W": "Partial Automation",
        }
        _ORCH_MAP = {
            "HWP": "Amelia Orchestrated",
            "10D": "Amelia Orchestrated",
            "02W": "Amelia Assisted",
            "03W": "Amelia Assisted",
            "4+W": "Out of Amelia Scope",
            "04+W": "Out of Amelia Scope",
            "2W": "Amelia Assisted",
            "3W": "Amelia Assisted",
        }
        drci_upper = (svc.drci or "").strip().upper()
        orch_lower = (svc.orch or "").strip().lower()

        if orch_lower == "out of scope":
            automation_scope = "Out of Scope"
            orchestration_scope = "Out of Amelia Scope"
        else:
            automation_scope = _AUTOMATION_MAP.get(drci_upper, "Unknown")
            orchestration_scope = _ORCH_MAP.get(drci_upper, "Unknown")

        writer.writerow(
            [
                svc.bsn,
                svc.name,
                svc.area or "",
                svc.drci or "",
                track,
                svc.status or "",
                svc.orch or "",
                svc.drro or "",
                svc.aiops or "",
                svc.prio or "",
                "Yes" if svc.cv else "No",
                svc.owner or "",
                svc.mgr or "",
                svc.sme or "",
                svc.trans or "",
                automation_scope,
                orchestration_scope,
                svc.comment or "",
                svc.created_at.isoformat() if svc.created_at else "",
                svc.updated_at.isoformat() if svc.updated_at else "",
            ]
        )

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=polaris_services.csv"},
    )


@router.get("", response_model=list[ServiceOut], summary="List all services")
@router.get("", response_model=list[ServiceOut], summary="List all services", include_in_schema=False)
async def list_services(
    area: Optional[str] = Query(default=None, description="Filter by area"),
    status: Optional[str] = Query(default=None, description="Filter by onboarding status"),
    track: Optional[str] = Query(default=None, description="Filter by track (CV or SRM)"),
    drci: Optional[str] = Query(default=None, description="Filter by DRCI code"),
    priority: Optional[str] = Query(default=None, description="Filter by priority"),
    q: Optional[str] = Query(default=None, description="Text search on name, BSN, or owner"),
    db: AsyncSession = DbDep,
) -> list[ServiceOut]:
    """
    Return all services with optional filters.

    All filter parameters are case-insensitive partial matches except track,
    which is an exact match after computing the track from DRCI.
    """
    stmt = select(Service).order_by(Service.name)

    if area:
        stmt = stmt.where(Service.area.ilike(f"%{area}%"))

    if status:
        stmt = stmt.where(Service.status.ilike(f"%{status}%"))

    if drci:
        stmt = stmt.where(Service.drci.ilike(f"%{drci}%"))

    if priority:
        stmt = stmt.where(Service.prio.ilike(f"%{priority}%"))

    if q:
        search_term = f"%{q}%"
        stmt = stmt.where(
            or_(
                Service.name.ilike(search_term),
                Service.bsn.ilike(search_term),
                Service.owner.ilike(search_term),
            )
        )

    result = await db.execute(stmt)
    services: list[Service] = list(result.scalars().all())

    # Apply track filter in Python (track is computed, not stored)
    if track:
        track_upper = track.strip().upper()
        services = [s for s in services if _track_from_drci(s.drci) == track_upper]

    return [ServiceOut.model_validate(s) for s in services]


@router.get("/{service_id}", response_model=ServiceOut, summary="Get a single service")
async def get_service(service_id: int, db: AsyncSession = DbDep) -> ServiceOut:
    """
    Return a single service by ID, including its phase states.

    Analysis results are not embedded here to keep payload size manageable;
    use GET /api/analysis/{service_id}/{phase_index} for analysis data.
    """
    service = await _get_service_or_404(service_id, db)
    return ServiceOut.model_validate(service)


@router.put(
    "/{service_id}/scope",
    response_model=ServiceOut,
    summary="Update scope and classification fields",
)
async def update_service_scope(
    service_id: int,
    body: ScopeEditRequest,
    db: AsyncSession = DbDep,
) -> ServiceOut:
    """
    Patch scope-related fields on a service.

    Only fields present in the request body (non-None) are updated.
    """
    service = await _get_service_or_404(service_id, db)

    update_data = body.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No fields provided to update",
        )

    for field, value in update_data.items():
        setattr(service, field, value if value != "" else None)

    db.add(service)
    await db.flush()
    await db.refresh(service)

    return ServiceOut.model_validate(service)
