from __future__ import annotations

import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import analysis, services

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="POLARIS API",
        version="1.0.0",
        description=(
            "Backend API for POLARIS — the DR Resiliency Orchestration Dashboard."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(services.router)
    app.include_router(analysis.router)

    @app.on_event("startup")
    async def on_startup() -> None:
        settings = get_settings()
        if not settings.azure_sql_server:
            logger.warning("AZURE_SQL_SERVER not configured — skipping database setup.")
            return
        try:
            from sqlalchemy import text
            from app.database import Base, get_engine
            from app.models import AnalysisResult, PhaseDocument, PhaseState, Service  # noqa: F401
            engine = get_engine()
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
                await conn.execute(text("SELECT 1"))
            logger.info("POLARIS API started — database tables verified/created.")
        except Exception as exc:
            logger.warning("Database connection failed at startup: %s", exc)

    @app.get("/health", tags=["health"])
    async def health_check() -> dict:
        return {"status": "ok", "service": "POLARIS API"}

    return app


app = create_app()
