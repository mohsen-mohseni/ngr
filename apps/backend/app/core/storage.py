"""Local file storage. Private uploads live in UPLOAD_DIR and are only served through authorized endpoints;
public media (article covers, logos) live in MEDIA_DIR and are served statically by nginx at /media."""

import contextlib
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings
from app.core.errors import AppError

CHUNK = 1024 * 1024

# extension -> (allowed content types, magic-byte prefixes; empty tuple = no binary signature check)
DOCUMENT_TYPES: dict[str, tuple[set[str], tuple[bytes, ...]]] = {
    "pdf": ({"application/pdf"}, (b"%PDF",)),
    "docx": (
        {"application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/octet-stream"},
        (b"PK\x03\x04",),
    ),
    "doc": ({"application/msword", "application/octet-stream"}, (b"\xd0\xcf\x11\xe0",)),
    "txt": ({"text/plain"}, ()),
    "png": ({"image/png"}, (b"\x89PNG",)),
    "jpg": ({"image/jpeg"}, (b"\xff\xd8\xff",)),
    "jpeg": ({"image/jpeg"}, (b"\xff\xd8\xff",)),
}
IMAGE_TYPES = {k: v for k, v in DOCUMENT_TYPES.items() if k in {"png", "jpg", "jpeg"}} | {
    "webp": ({"image/webp"}, (b"RIFF",)),
}


@dataclass
class StoredFile:
    key: str
    original_filename: str
    content_type: str
    size_bytes: int


def _extension(filename: str) -> str:
    return filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def _safe_name(filename: str) -> str:
    name = Path(filename).name.replace("\x00", "")
    return name[:255] or "file"


def _save(file: UploadFile, root: Path, allowed: dict[str, tuple[set[str], tuple[bytes, ...]]]) -> StoredFile:
    settings = get_settings()
    original = _safe_name(file.filename or "file")
    ext = _extension(original)
    if ext not in allowed:
        raise AppError("file_type_not_allowed", 422)
    content_types, signatures = allowed[ext]
    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    if content_type not in content_types:
        raise AppError("file_type_not_allowed", 422)

    now = datetime.now(UTC)
    key = f"{now:%Y/%m}/{uuid.uuid4().hex}.{ext}"
    target = root / key
    target.parent.mkdir(parents=True, exist_ok=True)

    size = 0
    first = True
    try:
        with target.open("wb") as out:
            while chunk := file.file.read(CHUNK):
                if first:
                    if signatures and not any(chunk.startswith(sig) for sig in signatures):
                        raise AppError("file_type_not_allowed", 422)
                    first = False
                size += len(chunk)
                if size > settings.max_upload_bytes:
                    raise AppError("file_too_large", 413)
                out.write(chunk)
        if size == 0:
            raise AppError("file_type_not_allowed", 422)
    except Exception:
        target.unlink(missing_ok=True)
        raise
    return StoredFile(key=key, original_filename=original, content_type=content_type, size_bytes=size)


def save_private(file: UploadFile) -> StoredFile:
    return _save(file, get_settings().upload_dir, DOCUMENT_TYPES)


def save_public_image(file: UploadFile) -> str:
    settings = get_settings()
    stored = _save(file, settings.media_dir, IMAGE_TYPES)
    return f"{settings.media_url_prefix}/{stored.key}"


def private_path(key: str) -> Path:
    root = get_settings().upload_dir.resolve()
    path = (root / key).resolve()
    if root not in path.parents:
        raise AppError("not_found", 404)
    return path


def delete_private(key: str) -> None:
    with contextlib.suppress(AppError):
        private_path(key).unlink(missing_ok=True)
