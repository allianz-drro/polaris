from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Service(Base):
    __tablename__ = "services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    bsn: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    area: Mapped[str | None] = mapped_column(String(100), nullable=True)
    drci: Mapped[str | None] = mapped_column(String(20), nullable=True)
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    orch: Mapped[str | None] = mapped_column(String(50), nullable=True)
    drro: Mapped[str | None] = mapped_column(String(100), nullable=True)
    aiops: Mapped[str | None] = mapped_column(String(100), nullable=True)
    prio: Mapped[str | None] = mapped_column(String(20), nullable=True)
    cv: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    owner: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mgr: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sme: Mapped[str | None] = mapped_column(String(200), nullable=True)
    trans: Mapped[str | None] = mapped_column(String(200), nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        onupdate=func.now(),
        nullable=True,
    )

    # Relationships
    phase_states: Mapped[list[PhaseState]] = relationship(
        "PhaseState",
        back_populates="service",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    phase_documents: Mapped[list[PhaseDocument]] = relationship(
        "PhaseDocument",
        back_populates="service",
        cascade="all, delete-orphan",
        lazy="select",
    )
    analysis_results: Mapped[list[AnalysisResult]] = relationship(
        "AnalysisResult",
        back_populates="service",
        cascade="all, delete-orphan",
        lazy="select",
    )


class PhaseState(Base):
    __tablename__ = "phase_states"
    __table_args__ = (
        UniqueConstraint("service_id", "phase_index", name="uq_phase_states_service_phase"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    service_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("services.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    phase_index: Mapped[int] = mapped_column(Integer, nullable=False)
    phase_name: Mapped[str] = mapped_column(String(50), nullable=False)
    is_complete: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Relationships
    service: Mapped[Service] = relationship("Service", back_populates="phase_states")


class PhaseDocument(Base):
    __tablename__ = "phase_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    service_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("services.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    phase_index: Mapped[int] = mapped_column(Integer, nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    blob_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    content_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    uploaded_by: Mapped[str | None] = mapped_column(String(200), nullable=True)

    # Relationships
    service: Mapped[Service] = relationship("Service", back_populates="phase_documents")
    analysis_results: Mapped[list[AnalysisResult]] = relationship(
        "AnalysisResult",
        back_populates="document",
        lazy="select",
    )


class AnalysisResult(Base):
    __tablename__ = "analysis_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    service_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("services.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    phase_index: Mapped[int] = mapped_column(Integer, nullable=False)
    document_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("phase_documents.id", ondelete="NO ACTION"),
        nullable=True,
    )
    analysis_type: Mapped[str] = mapped_column(
        String(50), nullable=False
    )  # "document" or "knowledge_base"
    gaps: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )  # Stored as JSON string; nvarchar(max) in MSSQL via Text
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    created_by: Mapped[str | None] = mapped_column(String(200), nullable=True)

    # Relationships
    service: Mapped[Service] = relationship("Service", back_populates="analysis_results")
    document: Mapped[PhaseDocument | None] = relationship(
        "PhaseDocument", back_populates="analysis_results"
    )
