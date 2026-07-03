from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from azure.storage.blob import (
    BlobSasPermissions,
    BlobServiceClient,
    generate_blob_sas,
)

from app.config import get_settings


def _get_blob_service_client() -> BlobServiceClient:
    settings = get_settings()
    return BlobServiceClient.from_connection_string(settings.azure_storage_connection_string)


def _get_container_name() -> str:
    return get_settings().azure_storage_container


def _blob_path(service_bsn: str, phase_index: int, filename: str) -> str:
    """Build a deterministic, unique blob path."""
    unique_prefix = uuid.uuid4().hex
    # Sanitise filename: replace spaces with underscores, keep extension
    safe_filename = filename.replace(" ", "_")
    return f"{service_bsn}/phase-{phase_index}/{unique_prefix}-{safe_filename}"


def upload_document(
    file_bytes: bytes,
    filename: str,
    service_bsn: str,
    phase_index: int,
) -> str:
    """
    Upload a document to Azure Blob Storage.

    Returns the full blob URL (without SAS token — store this in the DB and
    generate SAS URLs on demand via get_download_url).
    """
    client = _get_blob_service_client()
    container_name = _get_container_name()
    blob_path = _blob_path(service_bsn, phase_index, filename)

    blob_client = client.get_blob_client(container=container_name, blob=blob_path)
    blob_client.upload_blob(file_bytes, overwrite=True)

    return blob_client.url


def delete_document(blob_url: str) -> None:
    """
    Delete a blob given its URL.

    The URL is parsed to extract the blob name; the container name is taken
    from settings.
    """
    client = _get_blob_service_client()
    container_name = _get_container_name()

    parsed = urlparse(blob_url)
    # Blob path is everything after the container segment
    # URL format: https://<account>.blob.core.windows.net/<container>/<blob_path>
    path_parts = parsed.path.lstrip("/").split("/", 1)
    if len(path_parts) < 2:
        raise ValueError(f"Cannot parse blob path from URL: {blob_url}")

    blob_path = path_parts[1]
    blob_client = client.get_blob_client(container=container_name, blob=blob_path)
    blob_client.delete_blob(delete_snapshots="include")


def get_download_url(blob_url: str, expiry_hours: int = 1) -> str:
    """
    Generate a time-limited SAS URL for the given blob.

    The base blob URL (without query string) is used to extract the blob name.
    The account name and key are extracted from the connection string.
    """
    settings = get_settings()

    # Parse the connection string to extract AccountName and AccountKey
    conn_str_parts: dict[str, str] = {}
    for part in settings.azure_storage_connection_string.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            conn_str_parts[key.strip()] = value.strip()

    account_name = conn_str_parts.get("AccountName", "")
    account_key = conn_str_parts.get("AccountKey", "")
    container_name = _get_container_name()

    parsed = urlparse(blob_url)
    path_parts = parsed.path.lstrip("/").split("/", 1)
    if len(path_parts) < 2:
        raise ValueError(f"Cannot parse blob path from URL: {blob_url}")
    blob_path = path_parts[1]

    expiry = datetime.now(tz=timezone.utc) + timedelta(hours=expiry_hours)

    sas_token = generate_blob_sas(
        account_name=account_name,
        container_name=container_name,
        blob_name=blob_path,
        account_key=account_key,
        permission=BlobSasPermissions(read=True),
        expiry=expiry,
    )

    return f"{blob_url}?{sas_token}"
