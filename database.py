from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Annotated
from urllib.parse import quote_plus

from fastapi import Depends
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings


def _build_connection_string() -> str:
    settings = get_settings()
    driver = "ODBC+Driver+18+for+SQL+Server"
    password = quote_plus(settings.azure_sql_password)
    username = quote_plus(settings.azure_sql_username)
    return (
        f"mssql+aioodbc://{username}:{password}"
        f"@{settings.azure_sql_server}/{settings.azure_sql_database}"
        f"?driver={driver}&TrustServerCertificate=no&Encrypt=yes"
    )


class Base(DeclarativeBase):
    pass


def _create_engine():
    connection_string = _build_connection_string()
    return create_async_engine(
        connection_string,
        echo=False,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        pool_timeout=30,
        pool_recycle=1800,
    )


# Engine and session factory are created lazily so that missing env vars during
# import time do not immediately crash unrelated modules.
_engine = None
_async_session_factory = None


def get_engine():
    global _engine
    if _engine is None:
        _engine = _create_engine()
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _async_session_factory
    if _async_session_factory is None:
        _async_session_factory = async_sessionmaker(
            bind=get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
            autocommit=False,
        )
    return _async_session_factory


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


DbDep = Annotated[AsyncSession, Depends(get_db)]
