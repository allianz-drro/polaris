from __future__ import annotations

import json
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, computed_field, field_validator, model_validator

# ---------------------------------------------------------------------------
# Constants (mirroring prototype logic)
# ---------------------------------------------------------------------------

CV_DRCI_CODES: set[str] = {"HWP", "10D", "02W", "03W", "4+W", "04+W", "2W", "3W"}

# Orchestration scope mapping: drci code -> automation scope label
_AUTOMATION_SCOPE_MAP: dict[str, str] = {
    "HWP": "Full Automation",
    "10D": "Full Automation",
    "02W": "Partial Automation",
    "03W": "Partial Automation",
    "4+W": "Manual",
    "04+W": "Manual",
    "2W": "Partial Automation",
    "3W": "Partial Automation",
}

_ORCHESTRATION_SCOPE_MAP: dict[str, str] = {
    "HWP": "Amelia Orchestrated",
    "10D": "Amelia Orchestrated",
    "02W": "Amelia Assisted",
    "03W": "Amelia Assisted",
    "4+W": "Out of Amelia Scope",
    "04+W": "Out of Amelia Scope",
    "2W": "Amelia Assisted",
    "3W": "Amelia Assisted",
}


def _compute_track(drci: str | None) -> str:
    if not drci:
        return "SRM"
    return "CV" if drci.strip().upper() in CV_DRCI_CODES else "SRM"


def _compute_automation_scope(drci: str | None, orch: str | None) -> str:
    if orch and orch.strip().lower() == "out of scope":
        return "Out of Scope"
    if not drci:
        return "Unknown"
    return _AUTOMATION_SCOPE_MAP.get(drci.strip().upper(), "Unknown")


def _compute_orchestration_scope(drci: str | None, orch: str | None) -> str:
    if orch and orch.strip().lower() == "out of scope":
        return "Out of Amelia Scope"
    if not drci:
        return "Unknown"
    return _ORCHESTRATION_SCOPE_MAP.get(drci.strip().upper(), "Unknown")


# ---------------------------------------------------------------------------
# Phase schemas
# ---------------------------------------------------------------------------


class PhaseStateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_id: int
    phase_index: int
    phase_name: str
    is_complete: bool
    is_active: bool
    updated_at: Optional[datetime] = None


class PhaseDocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_id: int
    phase_index: int
    filename: str
    blob_url: str
    content_type: Optional[str] = None
    uploaded_at: datetime
    uploaded_by: Optional[str] = None


# ---------------------------------------------------------------------------
# Analysis schemas
# ---------------------------------------------------------------------------


class AnalysisGap(BaseModel):
    sev: Literal["Critical", "Optional"]
    gap: str
    sol: str


class AnalysisResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    service_id: int
    phase_index: int
    document_id: Optional[int] = None
    analysis_type: str
    gaps: list[AnalysisGap] = []
    created_at: datetime
    created_by: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def parse_gaps_json(cls, data: object) -> object:
        # When coming from ORM the gaps field is a JSON string; deserialise it.
        if hasattr(data, "__dict__") or hasattr(data, "__table__"):
            # ORM object — convert to dict-like access
            gaps_raw = getattr(data, "gaps", None)
            if isinstance(gaps_raw, str):
                try:
                    parsed = json.loads(gaps_raw)
                    # Temporarily set via object to let Pydantic handle it
                    data.__dict__["gaps"] = parsed  # type: ignore[union-attr]
                except (json.JSONDecodeError, TypeError):
                    data.__dict__["gaps"] = []  # type: ignore[union-attr]
        elif isinstance(data, dict):
            gaps_raw = data.get("gaps")
            if isinstance(gaps_raw, str):
                try:
                    data["gaps"] = json.loads(gaps_raw)
                except (json.JSONDecodeError, TypeError):
                    data["gaps"] = []
        return data


# ---------------------------------------------------------------------------
# Service schemas
# ---------------------------------------------------------------------------


class ServiceBase(BaseModel):
    bsn: str
    name: str
    area: Optional[str] = None
    drci: Optional[str] = None
    status: Optional[str] = None
    orch: Optional[str] = None
    drro: Optional[str] = None
    aiops: Optional[str] = None
    prio: Optional[str] = None
    cv: bool = False
    owner: Optional[str] = None
    mgr: Optional[str] = None
    sme: Optional[str] = None
    trans: Optional[str] = None
    comment: Optional[str] = None


class ServiceCreate(ServiceBase):
    pass


class ServiceUpdate(BaseModel):
    """Full update — all fields optional."""

    bsn: Optional[str] = None
    name: Optional[str] = None
    area: Optional[str] = None
    drci: Optional[str] = None
    status: Optional[str] = None
    orch: Optional[str] = None
    drro: Optional[str] = None
    aiops: Optional[str] = None
    prio: Optional[str] = None
    cv: Optional[bool] = None
    owner: Optional[str] = None
    mgr: Optional[str] = None
    sme: Optional[str] = None
    trans: Optional[str] = None
    comment: Optional[str] = None


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bsn: str
    name: str
    area: Optional[str] = None
    drci: Optional[str] = None
    status: Optional[str] = None
    orch: Optional[str] = None
    drro: Optional[str] = None
    aiops: Optional[str] = None
    prio: Optional[str] = None
    cv: bool = False
    owner: Optional[str] = None
    mgr: Optional[str] = None
    sme: Optional[str] = None
    trans: Optional[str] = None
    comment: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    # Nested
    phase_states: list[PhaseStateOut] = []

    # Computed fields
    @computed_field  # type: ignore[misc]
    @property
    def track(self) -> str:
        return _compute_track(self.drci)

    @computed_field  # type: ignore[misc]
    @property
    def status_label(self) -> str:
        if not self.status:
            return "Not Onboarded"
        mapping = {
            "Onboarded": "Onboarded",
            "Partially Onboarded": "Partially Onboarded",
        }
        return mapping.get(self.status, self.status)

    @computed_field  # type: ignore[misc]
    @property
    def automation_scope(self) -> str:
        return _compute_automation_scope(self.drci, self.orch)

    @computed_field  # type: ignore[misc]
    @property
    def orchestration_scope(self) -> str:
        return _compute_orchestration_scope(self.drci, self.orch)


# ---------------------------------------------------------------------------
# Request schemas
# ---------------------------------------------------------------------------


class ScopeEditRequest(BaseModel):
    status: Optional[str] = None
    orch: Optional[str] = None
    prio: Optional[str] = None
    drro: Optional[str] = None
    aiops: Optional[str] = None
    comment: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str | None) -> str | None:
        if v is None:
            return v
        allowed = {"Onboarded", "Partially Onboarded", ""}
        if v not in allowed:
            raise ValueError(f"status must be one of {allowed}")
        return v

    @field_validator("orch")
    @classmethod
    def validate_orch(cls, v: str | None) -> str | None:
        if v is None:
            return v
        allowed = {"In Scope", "Out of Scope", "Scope TBD", "Scope TBC", ""}
        if v not in allowed:
            raise ValueError(f"orch must be one of {allowed}")
        return v

    @field_validator("prio")
    @classmethod
    def validate_prio(cls, v: str | None) -> str | None:
        if v is None:
            return v
        allowed = {"P1", "P2", "P3", "P4", ""}
        if v not in allowed:
            raise ValueError(f"prio must be one of {allowed}")
        return v


class AnalysisRequest(BaseModel):
    service_id: int
    phase_index: int
    phase_name: str
    document_id: Optional[int] = None
