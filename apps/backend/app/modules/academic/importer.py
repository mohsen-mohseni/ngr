"""CSV import for directory data. Rows reference other records by slug/code; each row is validated with
the same Pydantic schema and saved with the same service function as the admin forms, inside a savepoint
so a bad row never affects the others. `dry_run` validates everything and rolls back."""

import csv
import io
from collections.abc import Callable
from typing import Any

from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.modules.academic import service
from app.modules.academic.models import Position, Professor, Program, ResearchField, University
from app.modules.academic.schemas import ImportError_, ImportResult, PositionIn, ProfessorIn, ProgramIn, UniversityIn

MAX_BYTES = 5 * 1024 * 1024
MAX_ROWS = 5000

COLUMNS: dict[str, list[str]] = {
    "universities": [
        "slug",
        "name",
        "name_fa",
        "country_code",
        "city",
        "website_url",
        "description",
        "ranking_note",
        "logo_url",
        "note_fa",
        "source_url",
        "last_verified_at",
        "is_published",
    ],
    "professors": [
        "slug",
        "full_name",
        "title",
        "university_slug",
        "department",
        "email",
        "email_hidden",
        "accepting_students",
        "research_fields",
        "bio",
        "profile_url",
        "lab_url",
        "scholar_url",
        "personal_website_url",
        "note_fa",
        "source_url",
        "last_verified_at",
        "is_published",
    ],
    "positions": [
        "slug",
        "title",
        "degree_level",
        "university_slug",
        "department",
        "professor_slug",
        "research_fields",
        "description",
        "requirements",
        "funding_status",
        "funding_type",
        "funding_note",
        "start_date",
        "deadline",
        "apply_url",
        "note_fa",
        "source_url",
        "last_verified_at",
        "is_published",
    ],
    "programs": [
        "slug",
        "name",
        "degree_level",
        "university_slug",
        "department",
        "research_fields",
        "description",
        "language_of_instruction",
        "duration_months",
        "tuition_note",
        "tuition_amount",
        "tuition_currency",
        "scholarship_available",
        "intake_note",
        "next_deadline",
        "min_gpa_note",
        "ielts_min",
        "toefl_min",
        "gre_required",
        "requirements",
        "apply_url",
        "note_fa",
        "source_url",
        "last_verified_at",
        "is_published",
    ],
}

_TRUE = {"1", "true", "yes", "y", "بله"}
_FALSE = {"0", "false", "no", "n", "خیر"}


class RowError(Exception):
    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


def template(entity: str) -> str:
    return ",".join(COLUMNS[entity]) + "\n"


def _clean(row: dict[str, str | None]) -> dict[str, Any]:
    cleaned: dict[str, Any] = {}
    for key, value in row.items():
        if key is None:
            continue
        value = (value or "").strip()
        if value == "":
            continue
        lowered = value.lower()
        if key in {"is_published", "email_hidden", "scholarship_available", "gre_required"}:
            if lowered in _TRUE:
                cleaned[key] = True
            elif lowered in _FALSE:
                cleaned[key] = False
            else:
                raise RowError(key, "expected yes/no")
            continue
        cleaned[key.strip()] = value
    return cleaned


def _university_id(db: Session, values: dict[str, Any]) -> int:
    slug = values.pop("university_slug", None)
    if not slug:
        raise RowError("university_slug", "required")
    university = service.university_by_slug(db, slug)
    if university is None:
        raise RowError("university_slug", f"unknown university '{slug}'")
    return university.id


def _department_id(db: Session, values: dict[str, Any], university_id: int) -> int | None:
    name = values.pop("department", None)
    return service.get_or_create_department(db, university_id, name).id if name else None


def _field_ids(db: Session, values: dict[str, Any]) -> list[int]:
    raw = values.pop("research_fields", None)
    if not raw:
        return []
    slugs = [s.strip() for s in raw.replace(",", ";").split(";") if s.strip()]
    found = dict(db.execute(select(ResearchField.slug, ResearchField.id).where(ResearchField.slug.in_(slugs))).all())
    missing = [s for s in slugs if s not in found]
    if missing:
        raise RowError("research_fields", f"unknown research fields: {', '.join(missing)}")
    return [found[s] for s in slugs]


def _existing(db: Session, model: Any, slug: str | None) -> Any:
    return db.scalar(select(model).where(model.slug == slug)) if slug else None


def _university(db: Session, values: dict[str, Any]) -> tuple[BaseModel, Any, Callable[..., Any]]:
    code = values.pop("country_code", None)
    country = service.country_by_code(db, code) if code else None
    if country is None:
        raise RowError("country_code", f"unknown country '{code}'")
    values["country_id"] = country.id
    return UniversityIn(**values), _existing(db, University, values.get("slug")), service.save_university


def _professor(db: Session, values: dict[str, Any]) -> tuple[BaseModel, Any, Callable[..., Any]]:
    values["university_id"] = _university_id(db, values)
    values["department_id"] = _department_id(db, values, values["university_id"])
    values["research_field_ids"] = _field_ids(db, values)
    return ProfessorIn(**values), _existing(db, Professor, values.get("slug")), service.save_professor


def _position(db: Session, values: dict[str, Any]) -> tuple[BaseModel, Any, Callable[..., Any]]:
    values["university_id"] = _university_id(db, values)
    values["department_id"] = _department_id(db, values, values["university_id"])
    values["research_field_ids"] = _field_ids(db, values)
    if professor_slug := values.pop("professor_slug", None):
        professor = _existing(db, Professor, professor_slug)
        if professor is None:
            raise RowError("professor_slug", f"unknown professor '{professor_slug}'")
        values["professor_id"] = professor.id
    return PositionIn(**values), _existing(db, Position, values.get("slug")), service.save_position


def _program(db: Session, values: dict[str, Any]) -> tuple[BaseModel, Any, Callable[..., Any]]:
    values["university_id"] = _university_id(db, values)
    values["department_id"] = _department_id(db, values, values["university_id"])
    values["research_field_ids"] = _field_ids(db, values)
    return ProgramIn(**values), _existing(db, Program, values.get("slug")), service.save_program


BUILDERS: dict[str, Callable[[Session, dict[str, Any]], tuple[BaseModel, Any, Callable[..., Any]]]] = {
    "universities": _university,
    "professors": _professor,
    "positions": _position,
    "programs": _program,
}


def run(db: Session, entity: str, raw: bytes, *, dry_run: bool) -> ImportResult:
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise AppError(
            "validation_error", 422, [{"field": "file", "code": "encoding", "message": "UTF-8 required"}]
        ) from exc

    reader = csv.DictReader(io.StringIO(text))
    header = [h.strip() for h in (reader.fieldnames or [])]
    unknown = sorted(set(header) - set(COLUMNS[entity]))
    if not header or unknown:
        message = f"unknown columns: {', '.join(unknown)}" if unknown else "missing header row"
        raise AppError("validation_error", 422, [{"field": "file", "code": "header", "message": message}])

    created = updated = 0
    errors: list[ImportError_] = []
    outer = db.begin_nested()
    for index, row in enumerate(reader, start=2):  # row 1 is the header
        if index - 1 > MAX_ROWS:
            errors.append(ImportError_(row=index, field="file", message=f"more than {MAX_ROWS} rows"))
            break
        savepoint = db.begin_nested()
        try:
            values = _clean(row)
            data, existing, save = BUILDERS[entity](db, values)
            save(db, data, existing)
            savepoint.commit()
            if existing is None:
                created += 1
            else:
                updated += 1
        except RowError as exc:
            savepoint.rollback()
            errors.append(ImportError_(row=index, field=exc.field, message=exc.message))
        except ValidationError as exc:
            savepoint.rollback()
            for err in exc.errors():
                field = ".".join(str(p) for p in err["loc"])
                errors.append(ImportError_(row=index, field=field, message=err["msg"]))
        except AppError as exc:
            savepoint.rollback()
            detail = exc.details[0] if exc.details else {"field": "row", "code": exc.code}
            errors.append(ImportError_(row=index, field=str(detail.get("field")), message=str(detail.get("code"))))

    if dry_run:
        outer.rollback()
    else:
        outer.commit()
    return ImportResult(created=created, updated=updated, errors=errors, dry_run=dry_run)
