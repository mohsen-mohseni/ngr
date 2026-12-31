"""Directory queries (public) and persistence helpers (admin + CSV import share them)."""

from collections.abc import Sequence
from datetime import date, timedelta
from typing import Any

from pydantic import BaseModel
from sqlalchemy import Select, and_, exists, func, or_, select, update
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import AppError, field_error
from app.core.text import search_condition, unique_slug
from app.modules.academic.models import (
    Country,
    Department,
    Position,
    Professor,
    Program,
    ResearchField,
    University,
    position_research_fields,
    professor_research_fields,
    program_research_fields,
)
from app.modules.academic.schemas import (
    PositionIn,
    ProfessorDetail,
    ProfessorIn,
    ProfessorSummary,
    ProgramIn,
    UniversityDetail,
    UniversityIn,
    UniversitySummary,
)
from app.modules.auth.models import User

# ---------------------------------------------------------------- lookups


def country_by_code(db: Session, code: str) -> Country | None:
    return db.scalar(select(Country).where(Country.code == code.upper()))


def university_by_slug(db: Session, slug: str) -> University | None:
    return db.scalar(select(University).where(University.slug == slug))


def field_ids_with_children(db: Session, slug: str) -> list[int]:
    field = db.scalar(select(ResearchField).where(ResearchField.slug == slug))
    if field is None:
        return [-1]
    child_ids = db.scalars(select(ResearchField.id).where(ResearchField.parent_id == field.id)).all()
    return [field.id, *child_ids]


def research_field_tree(db: Session) -> list[ResearchField]:
    return list(
        db.scalars(
            select(ResearchField)
            .where(ResearchField.parent_id.is_(None))
            .order_by(ResearchField.sort_order, ResearchField.name_en)
        )
    )


# ---------------------------------------------------------------- public filters


def _published_university() -> Any:
    return University.is_published.is_(True)


def _country_filter(stmt: Select[Any], country: str | None) -> Select[Any]:
    if country:
        stmt = stmt.join(Country, University.country_id == Country.id).where(Country.code == country.upper())
    return stmt


def _field_filter(db: Session, link_table: Any, owner_column: Any, field: str | None) -> Any:
    if not field:
        return None
    ids = field_ids_with_children(db, field)
    link_owner = next(c for c in link_table.c if c.name != "research_field_id")
    return exists().where(link_owner == owner_column, link_table.c.research_field_id.in_(ids))


def universities_query(db: Session, *, q: str | None, country: str | None) -> Select[Any]:
    stmt = select(University).where(_published_university())
    stmt = _country_filter(stmt, country)
    if q:
        stmt = stmt.where(or_(search_condition(db, [University.name], q), University.name_fa.ilike(f"%{q}%")))
    return stmt.order_by(University.name)


def professors_query(
    db: Session,
    *,
    q: str | None,
    country: str | None,
    university: str | None,
    field: str | None,
    accepting: str | None,
) -> Select[Any]:
    stmt = (
        select(Professor)
        .join(University, Professor.university_id == University.id)
        .where(Professor.is_published.is_(True), _published_university())
    )
    stmt = _country_filter(stmt, country)
    if university:
        stmt = stmt.where(University.slug == university)
    if accepting:
        stmt = stmt.where(Professor.accepting_students == accepting)
    if (cond := _field_filter(db, professor_research_fields, Professor.id, field)) is not None:
        stmt = stmt.where(cond)
    if q:
        stmt = stmt.where(search_condition(db, [Professor.full_name, Professor.bio], q))
    return stmt.order_by(Professor.full_name)


def positions_query(
    db: Session,
    *,
    q: str | None,
    country: str | None,
    university: str | None,
    field: str | None,
    funding_status: str | None,
    funding_type: str | None,
    degree_level: str | None,
    open_only: bool,
    professor: str | None = None,
    deadline_before: date | None,
    sort: str,
) -> Select[Any]:
    stmt = (
        select(Position)
        .join(University, Position.university_id == University.id)
        .where(Position.is_published.is_(True), _published_university())
    )
    stmt = _country_filter(stmt, country)
    if university:
        stmt = stmt.where(University.slug == university)
    if professor:
        stmt = stmt.join(Professor, Position.professor_id == Professor.id).where(Professor.slug == professor)
    if funding_status:
        stmt = stmt.where(Position.funding_status == funding_status)
    if funding_type:
        stmt = stmt.where(Position.funding_type == funding_type)
    if degree_level:
        stmt = stmt.where(Position.degree_level == degree_level)
    if open_only:
        stmt = stmt.where(or_(Position.deadline.is_(None), Position.deadline >= date.today()))
    if deadline_before:
        stmt = stmt.where(Position.deadline <= deadline_before)
    if (cond := _field_filter(db, position_research_fields, Position.id, field)) is not None:
        stmt = stmt.where(cond)
    if q:
        stmt = stmt.where(search_condition(db, [Position.title, Position.description], q))
    if sort == "deadline":
        # Positions with a known deadline first, soonest first.
        return stmt.order_by(Position.deadline.is_(None), Position.deadline, Position.id.desc())
    return stmt.order_by(Position.created_at.desc(), Position.id.desc())


def programs_query(
    db: Session,
    *,
    q: str | None,
    country: str | None,
    university: str | None,
    field: str | None,
    degree_level: str | None,
    scholarship: bool | None,
    max_ielts: float | None,
    sort: str,
) -> Select[Any]:
    stmt = (
        select(Program)
        .join(University, Program.university_id == University.id)
        .where(Program.is_published.is_(True), _published_university())
    )
    stmt = _country_filter(stmt, country)
    if university:
        stmt = stmt.where(University.slug == university)
    if degree_level:
        stmt = stmt.where(Program.degree_level == degree_level)
    if scholarship is not None:
        stmt = stmt.where(Program.scholarship_available.is_(scholarship))
    if max_ielts is not None:
        # "My IELTS is X": programs whose minimum is at most X (or unknown).
        stmt = stmt.where(or_(Program.ielts_min.is_(None), Program.ielts_min <= max_ielts))
    if (cond := _field_filter(db, program_research_fields, Program.id, field)) is not None:
        stmt = stmt.where(cond)
    if q:
        stmt = stmt.where(search_condition(db, [Program.name, Program.description], q))
    if sort == "deadline":
        return stmt.order_by(Program.next_deadline.is_(None), Program.next_deadline, Program.name)
    return stmt.order_by(Program.name)


# ---------------------------------------------------------------- output builders


def university_counts(db: Session, ids: Sequence[int]) -> dict[int, dict[str, int]]:
    counts: dict[int, dict[str, int]] = {
        i: {"professor_count": 0, "open_position_count": 0, "program_count": 0} for i in ids
    }
    if not ids:
        return counts
    queries = {
        "professor_count": select(Professor.university_id, func.count())
        .where(Professor.university_id.in_(ids), Professor.is_published.is_(True))
        .group_by(Professor.university_id),
        "open_position_count": select(Position.university_id, func.count())
        .where(
            Position.university_id.in_(ids),
            Position.is_published.is_(True),
            or_(Position.deadline.is_(None), Position.deadline >= date.today()),
        )
        .group_by(Position.university_id),
        "program_count": select(Program.university_id, func.count())
        .where(Program.university_id.in_(ids), Program.is_published.is_(True))
        .group_by(Program.university_id),
    }
    for key, stmt in queries.items():
        for university_id, count in db.execute(stmt):
            counts[university_id][key] = count
    return counts


def university_summaries(db: Session, universities: Sequence[University]) -> list[UniversitySummary]:
    counts = university_counts(db, [u.id for u in universities])
    return [UniversitySummary.model_validate(u).model_copy(update=counts[u.id]) for u in universities]


def university_detail(db: Session, university: University) -> UniversityDetail:
    counts = university_counts(db, [university.id])[university.id]
    return UniversityDetail.model_validate(university).model_copy(update=counts)


def _gate_email(out: ProfessorSummary, viewer: User | None) -> None:
    if viewer is None or (out.email_hidden and not viewer.is_admin):
        out.email = None


def professor_summary(professor: Professor, viewer: User | None) -> ProfessorSummary:
    out = ProfessorSummary.model_validate(professor)
    _gate_email(out, viewer)
    return out


def professor_detail(professor: Professor, viewer: User | None) -> ProfessorDetail:
    out = ProfessorDetail.model_validate(professor)
    _gate_email(out, viewer)
    return out


def increment_views(db: Session, model: type[Professor] | type[Position] | type[Program], obj_id: int) -> None:
    db.execute(update(model).where(model.id == obj_id).values(view_count=model.view_count + 1))
    db.commit()


# ---------------------------------------------------------------- persistence (admin + import)

_URL_FIELDS = {
    "source_url",
    "website_url",
    "profile_url",
    "lab_url",
    "scholar_url",
    "personal_website_url",
    "apply_url",
}


def _values(data: BaseModel, exclude: set[str]) -> dict[str, Any]:
    values = data.model_dump(exclude=exclude)
    for key in _URL_FIELDS & values.keys():
        if values[key] is not None:
            values[key] = str(values[key])
    return values


def _resolve_slug(db: Session, column: Any, requested: str | None, source: str, obj_id: int | None) -> str:
    if requested:
        taken = db.scalar(
            select(column.class_.id).where(column == requested, column.class_.id != (obj_id or 0)).limit(1)
        )
        if taken is not None:
            raise field_error("slug", "slug_taken", 409)
        return requested
    return unique_slug(db, column, source, exclude_id=obj_id)


def _research_fields(db: Session, ids: list[int]) -> list[ResearchField]:
    if not ids:
        return []
    fields = list(db.scalars(select(ResearchField).where(ResearchField.id.in_(ids))))
    if len(fields) != len(set(ids)):
        raise field_error("research_field_ids", "not_found")
    return fields


def _check_university(db: Session, university_id: int, department_id: int | None) -> None:
    if db.get(University, university_id) is None:
        raise field_error("university_id", "not_found")
    if department_id is not None:
        department = db.get(Department, department_id)
        if department is None or department.university_id != university_id:
            raise field_error("department_id", "not_found")


def save_university(db: Session, data: UniversityIn, obj: University | None = None) -> University:
    if db.get(Country, data.country_id) is None:
        raise field_error("country_id", "not_found")
    obj = obj or University()
    for key, value in _values(data, {"slug"}).items():
        setattr(obj, key, value)
    obj.slug = _resolve_slug(db, University.slug, data.slug, data.name, obj.id)
    db.add(obj)
    db.flush()
    return obj


def save_professor(db: Session, data: ProfessorIn, obj: Professor | None = None) -> Professor:
    _check_university(db, data.university_id, data.department_id)
    obj = obj or Professor()
    for key, value in _values(data, {"slug", "research_field_ids"}).items():
        setattr(obj, key, value)
    obj.research_fields = _research_fields(db, data.research_field_ids)
    obj.slug = _resolve_slug(db, Professor.slug, data.slug, data.full_name, obj.id)
    db.add(obj)
    db.flush()
    return obj


def save_position(db: Session, data: PositionIn, obj: Position | None = None) -> Position:
    _check_university(db, data.university_id, data.department_id)
    if data.professor_id is not None and db.get(Professor, data.professor_id) is None:
        raise field_error("professor_id", "not_found")
    obj = obj or Position()
    for key, value in _values(data, {"slug", "research_field_ids"}).items():
        setattr(obj, key, value)
    obj.research_fields = _research_fields(db, data.research_field_ids)
    obj.slug = _resolve_slug(db, Position.slug, data.slug, data.title, obj.id)
    db.add(obj)
    db.flush()
    return obj


def save_program(db: Session, data: ProgramIn, obj: Program | None = None) -> Program:
    _check_university(db, data.university_id, data.department_id)
    obj = obj or Program()
    for key, value in _values(data, {"slug", "research_field_ids"}).items():
        setattr(obj, key, value)
    obj.research_fields = _research_fields(db, data.research_field_ids)
    university = db.get(University, data.university_id)
    source = f"{data.name} {university.name if university else ''}"
    obj.slug = _resolve_slug(db, Program.slug, data.slug, source, obj.id)
    db.add(obj)
    db.flush()
    return obj


def get_or_create_department(db: Session, university_id: int, name: str) -> Department:
    department = db.scalar(select(Department).where(Department.university_id == university_id, Department.name == name))
    if department is None:
        department = Department(university_id=university_id, name=name)
        db.add(department)
        db.flush()
    return department


def ensure_deletable(db: Session, checks: list[tuple[Any, Any]]) -> None:
    for column, value in checks:
        if db.scalar(select(column).where(column == value).limit(1)) is not None:
            raise AppError("in_use", 409)


def stale_filter(column: Any, stale_days: int | None) -> Any:
    if not stale_days:
        return None
    return or_(column.is_(None), column < utcnow() - timedelta(days=stale_days))


def admin_text_filter(columns: list[Any], q: str | None) -> Any:
    if not q:
        return None
    return or_(*[c.ilike(f"%{q}%") for c in columns])


def combine(*conditions: Any) -> Any:
    active = [c for c in conditions if c is not None]
    return and_(*active) if active else None
