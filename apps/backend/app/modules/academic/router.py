"""Public directory endpoints (universities, professors, PhD positions, programs)."""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import exists, select

from app.core.deps import DB, OptionalUser
from app.core.enums import AcceptingStudents, DegreeLevel, FundingStatus, FundingType
from app.core.errors import not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Page, PageParams
from app.modules.academic import service
from app.modules.academic.models import Country, Position, Professor, Program, University
from app.modules.academic.schemas import (
    CountryOut,
    PositionDetail,
    PositionSummary,
    ProfessorDetail,
    ProfessorSummary,
    ProgramDetail,
    ProgramSummary,
    ResearchFieldOut,
    UniversityDetail,
    UniversitySummary,
)

router = APIRouter(tags=["directory"])


@router.get("/countries", response_model=list[CountryOut])
def list_countries(db: DB, all: bool = False) -> list[Country]:  # noqa: A002 - public query param name
    stmt = select(Country).order_by(Country.name_en)
    if not all:
        stmt = stmt.where(exists().where(University.country_id == Country.id, University.is_published.is_(True)))
    return list(db.scalars(stmt))


@router.get("/research-fields", response_model=list[ResearchFieldOut])
def list_research_fields(db: DB) -> list[ResearchFieldOut]:
    return [ResearchFieldOut.model_validate(f) for f in service.research_field_tree(db)]


@router.get("/universities", response_model=Page[UniversitySummary])
def list_universities(
    db: DB,
    q: str | None = Query(None, max_length=100),
    country: str | None = Query(None, min_length=2, max_length=2),
    params: PageParams = Depends(page_params),
) -> Page[UniversitySummary]:
    stmt = service.universities_query(db, q=q, country=country)
    page = paginate(db, stmt, params, lambda u: u)
    return Page(
        items=service.university_summaries(db, page.items),
        total=page.total,
        page=page.page,
        page_size=page.page_size,
    )


@router.get("/universities/{slug}", response_model=UniversityDetail)
def get_university(slug: str, db: DB) -> UniversityDetail:
    university = service.university_by_slug(db, slug)
    if university is None or not university.is_published:
        raise not_found()
    return service.university_detail(db, university)


@router.get("/professors", response_model=Page[ProfessorSummary])
def list_professors(
    db: DB,
    viewer: OptionalUser,
    q: str | None = Query(None, max_length=100),
    country: str | None = Query(None, min_length=2, max_length=2),
    university: str | None = None,
    field: str | None = None,
    accepting: AcceptingStudents | None = None,
    params: PageParams = Depends(page_params),
) -> Page[ProfessorSummary]:
    stmt = service.professors_query(db, q=q, country=country, university=university, field=field, accepting=accepting)
    return paginate(db, stmt, params, lambda p: service.professor_summary(p, viewer))


@router.get("/professors/{slug}", response_model=ProfessorDetail)
def get_professor(slug: str, db: DB, viewer: OptionalUser) -> ProfessorDetail:
    professor = db.scalar(select(Professor).where(Professor.slug == slug))
    if professor is None or not professor.is_published or not professor.university.is_published:
        raise not_found()
    out = service.professor_detail(professor, viewer)
    service.increment_views(db, Professor, professor.id)
    return out


@router.get("/positions", response_model=Page[PositionSummary])
def list_positions(
    db: DB,
    q: str | None = Query(None, max_length=100),
    country: str | None = Query(None, min_length=2, max_length=2),
    university: str | None = None,
    professor: str | None = None,
    field: str | None = None,
    funding_status: FundingStatus | None = None,
    funding_type: FundingType | None = None,
    degree_level: DegreeLevel | None = None,
    open_only: bool = True,
    deadline_before: date | None = None,
    sort: Literal["deadline", "newest"] = "deadline",
    params: PageParams = Depends(page_params),
) -> Page[PositionSummary]:
    stmt = service.positions_query(
        db,
        q=q,
        country=country,
        university=university,
        field=field,
        funding_status=funding_status,
        funding_type=funding_type,
        degree_level=degree_level,
        open_only=open_only,
        professor=professor,
        deadline_before=deadline_before,
        sort=sort,
    )
    return paginate(db, stmt, params, PositionSummary.model_validate)


@router.get("/positions/{slug}", response_model=PositionDetail)
def get_position(slug: str, db: DB) -> PositionDetail:
    position = db.scalar(select(Position).where(Position.slug == slug))
    if position is None or not position.is_published or not position.university.is_published:
        raise not_found()
    out = PositionDetail.model_validate(position)
    service.increment_views(db, Position, position.id)
    return out


@router.get("/programs", response_model=Page[ProgramSummary])
def list_programs(
    db: DB,
    q: str | None = Query(None, max_length=100),
    country: str | None = Query(None, min_length=2, max_length=2),
    university: str | None = None,
    field: str | None = None,
    degree_level: DegreeLevel | None = None,
    scholarship: bool | None = None,
    max_ielts: float | None = Query(None, ge=0, le=9),
    sort: Literal["deadline", "name"] = "deadline",
    params: PageParams = Depends(page_params),
) -> Page[ProgramSummary]:
    stmt = service.programs_query(
        db,
        q=q,
        country=country,
        university=university,
        field=field,
        degree_level=degree_level,
        scholarship=scholarship,
        max_ielts=max_ielts,
        sort=sort,
    )
    return paginate(db, stmt, params, ProgramSummary.model_validate)


@router.get("/programs/{slug}", response_model=ProgramDetail)
def get_program(slug: str, db: DB) -> ProgramDetail:
    program = db.scalar(select(Program).where(Program.slug == slug))
    if program is None or not program.is_published or not program.university.is_published:
        raise not_found()
    out = ProgramDetail.model_validate(program)
    service.increment_views(db, Program, program.id)
    return out
