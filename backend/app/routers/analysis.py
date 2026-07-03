from __future__ import annotations

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from fastapi import Form as FastAPIForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import AnalysisResult, PhaseDocument, Service
from app.schemas import AnalysisGap, AnalysisRequest, AnalysisResultOut, PhaseDocumentOut
from app.schemas import CV_DRCI_CODES
from app.services import blob_storage, document_parser
from app.services import azure_openai_service as openai_svc

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/analysis", tags=["analysis"])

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


async def _get_document_or_404(document_id: int, db: AsyncSession) -> PhaseDocument:
    result = await db.execute(select(PhaseDocument).where(PhaseDocument.id == document_id))
    doc = result.scalar_one_or_none()
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document {document_id} not found",
        )
    return doc


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@router.post(
    "/upload",
    response_model=PhaseDocumentOut,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a document for a service phase",
)
async def upload_document(
    service_id: int = FastAPIForm(..., description="Service ID"),
    phase_index: int = FastAPIForm(..., description="Phase index (0-6)"),
    file: UploadFile = ...,
    db: AsyncSession = DbDep,
) -> PhaseDocumentOut:
    """
    Accept a multipart file upload, store in Azure Blob Storage, and record
    the document metadata in the database.
    """
    if phase_index < 0 or phase_index > 6:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="phase_index must be between 0 and 6",
        )

    service = await _get_service_or_404(service_id, db)

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded file is empty",
        )

    content_type = file.content_type or "application/octet-stream"
    filename = file.filename or "upload"

    # Validate that we can parse this file type before uploading
    try:
        document_parser.extract_text(file_bytes, content_type, filename)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=str(exc),
        ) from exc

    # Upload to blob storage
    try:
        blob_url = blob_storage.upload_document(
            file_bytes=file_bytes,
            filename=filename,
            service_bsn=service.bsn,
            phase_index=phase_index,
        )
    except Exception as exc:
        logger.exception("Failed to upload document to blob storage")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Blob storage upload failed: {exc}",
        ) from exc

    # Persist document record
    doc = PhaseDocument(
        service_id=service_id,
        phase_index=phase_index,
        filename=filename,
        blob_url=blob_url,
        content_type=content_type,
        uploaded_by=None,  # Extend with auth context when available
    )
    db.add(doc)
    await db.flush()
    await db.refresh(doc)

    return PhaseDocumentOut.model_validate(doc)


@router.post(
    "/run",
    response_model=AnalysisResultOut,
    status_code=status.HTTP_201_CREATED,
    summary="Run gap analysis for a service phase",
)
async def run_analysis(
    body: AnalysisRequest,
    db: AsyncSession = DbDep,
) -> AnalysisResultOut:
    """
    Run an AI gap analysis for a service and phase.

    If document_id is provided the document is fetched from blob storage,
    text extracted, and sent to Azure OpenAI for document-grounded analysis.

    If document_id is omitted a knowledge-base analysis is performed using
    the model's general knowledge of DR onboarding best practices.
    """
    service = await _get_service_or_404(body.service_id, db)
    track = _track_from_drci(service.drci)

    gaps: list[dict]
    analysis_type: str

    if body.document_id is not None:
        # Document-grounded analysis
        doc = await _get_document_or_404(body.document_id, db)

        # Retrieve document bytes from blob storage via SAS URL
        try:
            import httpx

            sas_url = blob_storage.get_download_url(doc.blob_url, expiry_hours=1)
            async with httpx.AsyncClient(timeout=60.0) as http_client:
                response = await http_client.get(sas_url)
                response.raise_for_status()
                file_bytes = response.content
        except Exception as exc:
            logger.exception("Failed to fetch document from blob storage")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to retrieve document from storage: {exc}",
            ) from exc

        # Extract text
        try:
            raw_text = document_parser.extract_text(
                file_bytes,
                doc.content_type or "application/octet-stream",
                doc.filename,
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Could not extract text from document: {exc}",
            ) from exc

        truncated_text = document_parser.truncate_for_llm(raw_text)

        try:
            gaps = await openai_svc.analyze_document(
                document_text=truncated_text,
                service_name=service.name,
                drci=service.drci or "Unknown",
                track=track,
                phase_name=body.phase_name,
                phase_index=body.phase_index,
            )
        except Exception as exc:
            logger.exception("Azure OpenAI document analysis failed")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"OpenAI analysis failed: {exc}",
            ) from exc

        analysis_type = "document"

    else:
        # Knowledge-base analysis (no document)
        try:
            gaps = await openai_svc.analyze_knowledge_base(
                service_name=service.name,
                drci=service.drci or "Unknown",
                track=track,
                phase_name=body.phase_name,
            )
        except Exception as exc:
            logger.exception("Azure OpenAI knowledge-base analysis failed")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"OpenAI analysis failed: {exc}",
            ) from exc

        analysis_type = "knowledge_base"

    # Validate gaps through Pydantic before storing
    validated_gaps: list[AnalysisGap] = []
    for raw_gap in gaps:
        try:
            validated_gaps.append(AnalysisGap.model_validate(raw_gap))
        except Exception:
            logger.warning("Skipping malformed gap item: %s", raw_gap)

    gaps_json = json.dumps([g.model_dump() for g in validated_gaps], ensure_ascii=False)

    result = AnalysisResult(
        service_id=body.service_id,
        phase_index=body.phase_index,
        document_id=body.document_id,
        analysis_type=analysis_type,
        gaps=gaps_json,
        created_by=None,  # Extend with auth context when available
    )
    db.add(result)
    await db.flush()
    await db.refresh(result)

    return AnalysisResultOut.model_validate(result)


@router.get(
    "/{service_id}/{phase_index}",
    response_model=AnalysisResultOut,
    summary="Get latest analysis result for a service phase",
)
async def get_latest_analysis(
    service_id: int,
    phase_index: int,
    db: AsyncSession = DbDep,
) -> AnalysisResultOut:
    """
    Return the most recent analysis result for the given service and phase.

    Returns 404 if no analysis has been run yet.
    """
    stmt = (
        select(AnalysisResult)
        .where(
            AnalysisResult.service_id == service_id,
            AnalysisResult.phase_index == phase_index,
        )
        .order_by(AnalysisResult.created_at.desc())
        .limit(1)
    )
    result = await db.execute(stmt)
    analysis = result.scalar_one_or_none()

    if analysis is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                f"No analysis found for service {service_id}, phase {phase_index}"
            ),
        )

    return AnalysisResultOut.model_validate(analysis)
