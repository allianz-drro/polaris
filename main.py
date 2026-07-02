from __future__ import annotations

import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import analysis, services

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Application factory
# ---------------------------------------------------------------------------


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="POLARIS API",
        version="1.0.0",
        description=(
            "Backend API for POLARIS — the DR Resiliency Orchestration Dashboard. "
            "Provides service registry management, document storage, and AI-powered "
            "gap analysis for disaster recovery onboarding workflows."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    # -----------------------------------------------------------------------
    # CORS
    # -----------------------------------------------------------------------
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # -----------------------------------------------------------------------
    # Routers
    # -----------------------------------------------------------------------
    app.include_router(services.router)
    app.include_router(analysis.router)

    # -----------------------------------------------------------------------
    # Exception handlers
    # -----------------------------------------------------------------------

    @app.exception_handler(404)
    async def not_found_handler(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={
                "detail": "The requested resource was not found.",
                "path": str(request.url.path),
            },
        )

    @app.exception_handler(500)
    async def internal_error_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error on %s", request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "An internal server error occurred. Please try again later.",
                "path": str(request.url.path),
            },
        )

    # -----------------------------------------------------------------------
    # Startup
    # -----------------------------------------------------------------------

    @app.on_event("startup")
    async def on_startup() -> None:
        """
        Create all database tables on startup if they do not already exist.

        In production you would typically run Alembic migrations instead, but
        create_all is safe to call repeatedly and suitable for an MVP.
        """
        from sqlalchemy import text

        from app.database import Base, get_engine
        from app.models import AnalysisResult, PhaseDocument, PhaseState, Service  # noqa: F401

        engine = get_engine()
        async with engine.begin() as conn:
            # Use run_sync to call the synchronous create_all within the async context
            await conn.run_sync(Base.metadata.create_all)
            # Smoke-test connectivity
            await conn.execute(text("SELECT 1"))

        logger.info("POLARIS API started — database tables verified/created.")

    # -----------------------------------------------------------------------
    # Health check
    # -----------------------------------------------------------------------

    @app.get(
        "/health",
        tags=["health"],
        summary="Health check",
        response_description="Service health status",
    )
    async def health_check() -> dict:
        return {"status": "ok", "service": "POLARIS API"}

    return app


# ---------------------------------------------------------------------------
# Application instance (used by uvicorn)
# ---------------------------------------------------------------------------

app = create_app()
