from __future__ import annotations

import io
from pathlib import Path


# ---------------------------------------------------------------------------
# PDF extraction
# ---------------------------------------------------------------------------


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract all text from a PDF using pypdf."""
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(file_bytes))
    parts: list[str] = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            parts.append(text)
    return "\n".join(parts)


# ---------------------------------------------------------------------------
# DOCX extraction
# ---------------------------------------------------------------------------


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract all text from a .docx file using python-docx."""
    from docx import Document

    doc = Document(io.BytesIO(file_bytes))
    parts: list[str] = []

    # Main body paragraphs
    for para in doc.paragraphs:
        if para.text.strip():
            parts.append(para.text)

    # Tables
    for table in doc.tables:
        for row in table.rows:
            row_text = "\t".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                parts.append(row_text)

    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Excel extraction
# ---------------------------------------------------------------------------


def extract_text_from_excel(file_bytes: bytes) -> str:
    """Extract all cell text from all sheets of an .xlsx workbook using openpyxl."""
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True)
    parts: list[str] = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        parts.append(f"=== Sheet: {sheet_name} ===")
        for row in ws.iter_rows(values_only=True):
            cells = [str(cell) for cell in row if cell is not None and str(cell).strip()]
            if cells:
                parts.append("\t".join(cells))

    wb.close()
    return "\n".join(parts)


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------

_CONTENT_TYPE_MAP: dict[str, str] = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "docx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-excel": "xlsx",
    "text/plain": "txt",
    "text/csv": "txt",
}

_EXT_MAP: dict[str, str] = {
    ".pdf": "pdf",
    ".docx": "docx",
    ".doc": "docx",
    ".xlsx": "xlsx",
    ".xls": "xlsx",
    ".txt": "txt",
    ".csv": "txt",
}


def extract_text(file_bytes: bytes, content_type: str, filename: str) -> str:
    """
    Dispatch to the appropriate extractor based on content_type or filename extension.

    Raises ValueError for unsupported file types.
    """
    # Normalise content type (strip parameters like '; charset=utf-8')
    ct_base = content_type.split(";")[0].strip().lower()
    kind = _CONTENT_TYPE_MAP.get(ct_base)

    if kind is None:
        # Fall back to file extension
        ext = Path(filename).suffix.lower()
        kind = _EXT_MAP.get(ext)

    if kind is None:
        raise ValueError(
            f"Unsupported file type: content_type='{content_type}', filename='{filename}'. "
            f"Supported: PDF, DOCX, XLSX, TXT, CSV."
        )

    if kind == "pdf":
        return extract_text_from_pdf(file_bytes)
    elif kind == "docx":
        return extract_text_from_docx(file_bytes)
    elif kind == "xlsx":
        return extract_text_from_excel(file_bytes)
    elif kind == "txt":
        # Try UTF-8 first, then fall back to latin-1
        try:
            return file_bytes.decode("utf-8")
        except UnicodeDecodeError:
            return file_bytes.decode("latin-1", errors="replace")
    else:
        raise ValueError(f"Internal error: unhandled kind '{kind}'")


# ---------------------------------------------------------------------------
# LLM truncation
# ---------------------------------------------------------------------------


def truncate_for_llm(text: str, max_chars: int = 12000) -> str:
    """
    Smart-truncate text for LLM context windows.

    If text fits within max_chars it is returned unchanged. Otherwise the
    first 8000 characters and the last 4000 characters are kept with a
    truncation notice inserted between them.

    The split is adjusted proportionally when max_chars != 12000 to maintain
    the 2:1 head-to-tail ratio.
    """
    if len(text) <= max_chars:
        return text

    head_chars = (max_chars * 2) // 3
    tail_chars = max_chars - head_chars

    head = text[:head_chars]
    tail = text[-tail_chars:]
    notice = (
        f"\n\n[... {len(text) - head_chars - tail_chars:,} characters truncated "
        f"(document too long for single context window) ...]\n\n"
    )
    return head + notice + tail
