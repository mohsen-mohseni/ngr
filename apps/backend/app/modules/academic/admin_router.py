from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import select

from app.core.deps import DB, AdminUser
from app.core.errors import AppError, field_error, not_found
from app.core.pagination import page_params, paginate
from app.core.schemas import Page, PageParams
from app.core.text import unique_slug
from app.modules.academic import importer, service
from app.modules.academic.models import (
    Country,
    Department,
    Position,
    Professor,
    Program,
    ResearchField,
    University,
)
from app.modules.academic.schemas import (
    AdminPositionOut,
    AdminProfessorOut,
    AdminProgramOut,
    AdminResearchFieldOut,
    AdminUniversityOut,
    CountryIn,
    CountryOut,
    DepartmentIn,
    DepartmentOut,
    ImportResult,
    PositionIn,
    ProfessorIn,
    ProgramIn,
    ResearchFieldIn,
    UniversityIn,
)
from app.modules.audit.service import record

router = APIRouter(prefix="/admin", tags=["admin: directory"])

ImportEntity = Literal["universities", "professors", "positions", "programs"]


def _get[T](db: DB, model: type[T], obj_id: int) -> T:
    obj = db.get(model, obj_id)
    if obj is None:
        raise not_found()
    return obj


# ---------------------------------------------------------------- countries


@router.get("/countries", response_model=list[CountryOut])
def admin_list_countries(db: DB, _: AdminUser) -> list[Country]:
    return list(db.scalars(select(Country).order_by(Country.name_en)))


def _save_country(db: DB, data: CountryIn, obj: Country | None) -> Country:
    code = data.code.upper()
    clash = db.scalar(select(Country).where(Country.code == code, Country.id != (obj.id if obj else 0)))
    if clash is not None:
        raise field_error("code", "conflict", 409)
    obj = obj or Country()
    obj.code, obj.name_en, obj.name_fa = code, data.name_en, data.name_fa
    obj.slug = data.slug or unique_slug(db, Country.slug, data.name_en, exclude_id=obj.id)
    db.add(obj)
    db.flush()
    return obj


@router.post("/countries", response_model=CountryOut, status_code=201)
def admin_create_country(data: CountryIn, db: DB, user: AdminUser, request: Request) -> Country:
    country = _save_country(db, data, None)
    record(db, user, "country.create", "country", country.id, data.model_dump(), request)
    db.commit()
    return country


@router.put("/countries/{obj_id}", response_model=CountryOut)
def admin_update_country(obj_id: int, data: CountryIn, db: DB, user: AdminUser, request: Request) -> Country:
    country = _save_country(db, data, _get(db, Country, obj_id))
    record(db, user, "country.update", "country", obj_id, data.model_dump(), request)
    db.commit()
    return country


@router.delete("/countries/{obj_id}", status_code=204)
def admin_delete_country(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    country = _get(db, Country, obj_id)
    service.ensure_deletable(db, [(University.country_id, obj_id)])
    db.delete(country)
    record(db, user, "country.delete", "country", obj_id, None, request)
    db.commit()


# ---------------------------------------------------------------- research fields


@router.get("/research-fields", response_model=list[AdminResearchFieldOut])
def admin_list_fields(db: DB, _: AdminUser) -> list[ResearchField]:
    return list(db.scalars(select(ResearchField).order_by(ResearchField.parent_id, ResearchField.sort_order)))


def _save_field(db: DB, data: ResearchFieldIn, obj: ResearchField | None) -> ResearchField:
    if data.parent_id is not None:
        parent = db.get(ResearchField, data.parent_id)
        # Two-level taxonomy: a parent must itself be top-level, and not the field itself.
        if parent is None or parent.parent_id is not None or (obj and parent.id == obj.id):
            raise field_error("parent_id", "invalid")
        if obj is not None and db.scalar(select(ResearchField.id).where(ResearchField.parent_id == obj.id)):
            raise field_error("parent_id", "invalid")
    obj = obj or ResearchField()
    obj.parent_id, obj.name_en, obj.name_fa, obj.sort_order = (
        data.parent_id,
        data.name_en,
        data.name_fa,
        data.sort_order,
    )
    if data.slug:
        clash = db.scalar(
            select(ResearchField.id).where(ResearchField.slug == data.slug, ResearchField.id != (obj.id or 0))
        )
        if clash:
            raise field_error("slug", "slug_taken", 409)
        obj.slug = data.slug
    else:
        obj.slug = unique_slug(db, ResearchField.slug, data.name_en, exclude_id=obj.id)
    db.add(obj)
    db.flush()
    return obj


@router.post("/research-fields", response_model=AdminResearchFieldOut, status_code=201)
def admin_create_field(data: ResearchFieldIn, db: DB, user: AdminUser, request: Request) -> ResearchField:
    field = _save_field(db, data, None)
    record(db, user, "research_field.create", "research_field", field.id, data.model_dump(), request)
    db.commit()
    return field


@router.put("/research-fields/{obj_id}", response_model=AdminResearchFieldOut)
def admin_update_field(obj_id: int, data: ResearchFieldIn, db: DB, user: AdminUser, request: Request) -> ResearchField:
    field = _save_field(db, data, _get(db, ResearchField, obj_id))
    record(db, user, "research_field.update", "research_field", obj_id, data.model_dump(), request)
    db.commit()
    return field


@router.delete("/research-fields/{obj_id}", status_code=204)
def admin_delete_field(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    field = _get(db, ResearchField, obj_id)
    service.ensure_deletable(db, [(ResearchField.parent_id, obj_id)])
    db.delete(field)
    record(db, user, "research_field.delete", "research_field", obj_id, None, request)
    db.commit()


# ---------------------------------------------------------------- universities


def _admin_university(db: DB, university: University) -> AdminUniversityOut:
    counts = service.university_counts(db, [university.id])[university.id]
    return AdminUniversityOut.model_validate(university).model_copy(update=counts)


@router.get("/universities", response_model=Page[AdminUniversityOut])
def admin_list_universities(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    country_id: int | None = None,
    published: bool | None = None,
    stale_days: int | None = Query(None, ge=1),
    params: PageParams = Depends(page_params),
) -> Page[AdminUniversityOut]:
    stmt = select(University).order_by(University.name)
    condition = service.combine(
        service.admin_text_filter([University.name, University.name_fa, University.city], q),
        University.country_id == country_id if country_id else None,
        University.is_published.is_(published) if published is not None else None,
        service.stale_filter(University.last_verified_at, stale_days),
    )
    if condition is not None:
        stmt = stmt.where(condition)
    return paginate(db, stmt, params, lambda u: _admin_university(db, u))


@router.get("/universities/{obj_id}", response_model=AdminUniversityOut)
def admin_get_university(obj_id: int, db: DB, _: AdminUser) -> AdminUniversityOut:
    return _admin_university(db, _get(db, University, obj_id))


@router.post("/universities", response_model=AdminUniversityOut, status_code=201)
def admin_create_university(data: UniversityIn, db: DB, user: AdminUser, request: Request) -> AdminUniversityOut:
    university = service.save_university(db, data)
    record(db, user, "university.create", "university", university.id, {"name": data.name}, request)
    db.commit()
    return _admin_university(db, university)


@router.put("/universities/{obj_id}", response_model=AdminUniversityOut)
def admin_update_university(
    obj_id: int, data: UniversityIn, db: DB, user: AdminUser, request: Request
) -> AdminUniversityOut:
    university = service.save_university(db, data, _get(db, University, obj_id))
    record(db, user, "university.update", "university", obj_id, {"name": data.name}, request)
    db.commit()
    return _admin_university(db, university)


@router.delete("/universities/{obj_id}", status_code=204)
def admin_delete_university(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    university = _get(db, University, obj_id)
    service.ensure_deletable(
        db,
        [(Professor.university_id, obj_id), (Position.university_id, obj_id), (Program.university_id, obj_id)],
    )
    db.delete(university)
    record(db, user, "university.delete", "university", obj_id, {"name": university.name}, request)
    db.commit()


@router.post("/universities/{obj_id}/departments", response_model=DepartmentOut, status_code=201)
def admin_create_department(obj_id: int, data: DepartmentIn, db: DB, user: AdminUser, request: Request) -> Department:
    _get(db, University, obj_id)
    exists_ = db.scalar(select(Department.id).where(Department.university_id == obj_id, Department.name == data.name))
    if exists_:
        raise field_error("name", "conflict", 409)
    department = Department(
        university_id=obj_id, name=data.name, website_url=str(data.website_url) if data.website_url else None
    )
    db.add(department)
    db.flush()
    record(db, user, "department.create", "department", department.id, {"name": data.name}, request)
    db.commit()
    return department


@router.put("/departments/{obj_id}", response_model=DepartmentOut)
def admin_update_department(obj_id: int, data: DepartmentIn, db: DB, user: AdminUser, request: Request) -> Department:
    department = _get(db, Department, obj_id)
    department.name = data.name
    department.website_url = str(data.website_url) if data.website_url else None
    record(db, user, "department.update", "department", obj_id, {"name": data.name}, request)
    db.commit()
    return department


@router.delete("/departments/{obj_id}", status_code=204)
def admin_delete_department(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    department = _get(db, Department, obj_id)
    db.delete(department)
    record(db, user, "department.delete", "department", obj_id, None, request)
    db.commit()


# ---------------------------------------------------------------- professors / positions / programs


def _directory_filters(
    model: type[Professor] | type[Position] | type[Program],
    text_cols: list[Any],
    *,
    q: str | None,
    university_id: int | None,
    published: bool | None,
    stale_days: int | None,
) -> Any:
    return service.combine(
        service.admin_text_filter(text_cols, q),
        model.university_id == university_id if university_id else None,
        model.is_published.is_(published) if published is not None else None,
        service.stale_filter(model.last_verified_at, stale_days),
    )


@router.get("/professors", response_model=Page[AdminProfessorOut])
def admin_list_professors(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    university_id: int | None = None,
    published: bool | None = None,
    stale_days: int | None = Query(None, ge=1),
    params: PageParams = Depends(page_params),
) -> Page[AdminProfessorOut]:
    stmt = select(Professor).order_by(Professor.full_name)
    condition = _directory_filters(
        Professor,
        [Professor.full_name, Professor.email],
        q=q,
        university_id=university_id,
        published=published,
        stale_days=stale_days,
    )
    if condition is not None:
        stmt = stmt.where(condition)
    return paginate(db, stmt, params, AdminProfessorOut.model_validate)


@router.get("/professors/{obj_id}", response_model=AdminProfessorOut)
def admin_get_professor(obj_id: int, db: DB, _: AdminUser) -> Professor:
    return _get(db, Professor, obj_id)


@router.post("/professors", response_model=AdminProfessorOut, status_code=201)
def admin_create_professor(data: ProfessorIn, db: DB, user: AdminUser, request: Request) -> Professor:
    professor = service.save_professor(db, data)
    record(db, user, "professor.create", "professor", professor.id, {"name": data.full_name}, request)
    db.commit()
    return professor


@router.put("/professors/{obj_id}", response_model=AdminProfessorOut)
def admin_update_professor(obj_id: int, data: ProfessorIn, db: DB, user: AdminUser, request: Request) -> Professor:
    professor = service.save_professor(db, data, _get(db, Professor, obj_id))
    record(db, user, "professor.update", "professor", obj_id, {"name": data.full_name}, request)
    db.commit()
    return professor


@router.delete("/professors/{obj_id}", status_code=204)
def admin_delete_professor(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    professor = _get(db, Professor, obj_id)
    db.delete(professor)
    record(db, user, "professor.delete", "professor", obj_id, {"name": professor.full_name}, request)
    db.commit()


@router.get("/positions", response_model=Page[AdminPositionOut])
def admin_list_positions(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    university_id: int | None = None,
    published: bool | None = None,
    stale_days: int | None = Query(None, ge=1),
    params: PageParams = Depends(page_params),
) -> Page[AdminPositionOut]:
    stmt = select(Position).order_by(Position.id.desc())
    condition = _directory_filters(
        Position, [Position.title], q=q, university_id=university_id, published=published, stale_days=stale_days
    )
    if condition is not None:
        stmt = stmt.where(condition)
    return paginate(db, stmt, params, AdminPositionOut.model_validate)


@router.get("/positions/{obj_id}", response_model=AdminPositionOut)
def admin_get_position(obj_id: int, db: DB, _: AdminUser) -> Position:
    return _get(db, Position, obj_id)


@router.post("/positions", response_model=AdminPositionOut, status_code=201)
def admin_create_position(data: PositionIn, db: DB, user: AdminUser, request: Request) -> Position:
    position = service.save_position(db, data)
    record(db, user, "position.create", "position", position.id, {"title": data.title}, request)
    db.commit()
    return position


@router.put("/positions/{obj_id}", response_model=AdminPositionOut)
def admin_update_position(obj_id: int, data: PositionIn, db: DB, user: AdminUser, request: Request) -> Position:
    position = service.save_position(db, data, _get(db, Position, obj_id))
    record(db, user, "position.update", "position", obj_id, {"title": data.title}, request)
    db.commit()
    return position


@router.delete("/positions/{obj_id}", status_code=204)
def admin_delete_position(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    position = _get(db, Position, obj_id)
    db.delete(position)
    record(db, user, "position.delete", "position", obj_id, {"title": position.title}, request)
    db.commit()


@router.get("/programs", response_model=Page[AdminProgramOut])
def admin_list_programs(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    university_id: int | None = None,
    published: bool | None = None,
    stale_days: int | None = Query(None, ge=1),
    params: PageParams = Depends(page_params),
) -> Page[AdminProgramOut]:
    stmt = select(Program).order_by(Program.name)
    condition = _directory_filters(
        Program, [Program.name], q=q, university_id=university_id, published=published, stale_days=stale_days
    )
    if condition is not None:
        stmt = stmt.where(condition)
    return paginate(db, stmt, params, AdminProgramOut.model_validate)


@router.get("/programs/{obj_id}", response_model=AdminProgramOut)
def admin_get_program(obj_id: int, db: DB, _: AdminUser) -> Program:
    return _get(db, Program, obj_id)


@router.post("/programs", response_model=AdminProgramOut, status_code=201)
def admin_create_program(data: ProgramIn, db: DB, user: AdminUser, request: Request) -> Program:
    program = service.save_program(db, data)
    record(db, user, "program.create", "program", program.id, {"name": data.name}, request)
    db.commit()
    return program


@router.put("/programs/{obj_id}", response_model=AdminProgramOut)
def admin_update_program(obj_id: int, data: ProgramIn, db: DB, user: AdminUser, request: Request) -> Program:
    program = service.save_program(db, data, _get(db, Program, obj_id))
    record(db, user, "program.update", "program", obj_id, {"name": data.name}, request)
    db.commit()
    return program


@router.delete("/programs/{obj_id}", status_code=204)
def admin_delete_program(obj_id: int, db: DB, user: AdminUser, request: Request) -> None:
    program = _get(db, Program, obj_id)
    db.delete(program)
    record(db, user, "program.delete", "program", obj_id, {"name": program.name}, request)
    db.commit()


# ---------------------------------------------------------------- CSV import


@router.get("/import/{entity}/template", response_class=PlainTextResponse)
def import_template(entity: ImportEntity, _: AdminUser) -> PlainTextResponse:
    return PlainTextResponse(
        importer.template(entity),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{entity}-template.csv"'},
    )


@router.post("/import/{entity}", response_model=ImportResult)
def import_csv(
    entity: ImportEntity,
    db: DB,
    user: AdminUser,
    request: Request,
    file: Annotated[UploadFile, File()],
    dry_run: bool = True,
) -> ImportResult:
    raw = file.file.read(importer.MAX_BYTES + 1)
    if len(raw) > importer.MAX_BYTES:
        raise AppError("file_too_large", 413)
    result = importer.run(db, entity, raw, dry_run=dry_run)
    if not dry_run:
        record(
            db,
            user,
            "import.run",
            entity,
            None,
            {"created": result.created, "updated": result.updated, "errors": len(result.errors)},
            request,
        )
        db.commit()
    return result
