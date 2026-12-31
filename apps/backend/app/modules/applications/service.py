from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import DegreeLevel
from app.core.errors import field_error, not_found
from app.modules.academic.models import Position, Professor, Program, University
from app.modules.applications.models import Application, ChecklistItem
from app.modules.applications.schemas import ApplicationDetailOut, ApplicationIn, ApplicationOut
from app.modules.auth.models import User
from app.modules.documents.models import Document

_DEFAULT_CHECKLIST: dict[str, list[tuple[str, str]]] = {
    "common": [
        ("Updated CV", "رزومهٔ به‌روز"),
        ("Statement of purpose / motivation letter", "انگیزه‌نامه (SOP)"),
        ("Transcripts", "ریزنمرات"),
        ("Degree certificates", "مدارک تحصیلی"),
        ("Language test certificate", "مدرک زبان"),
        ("Recommendation letters", "توصیه‌نامه‌ها"),
        ("Application fee", "هزینهٔ اپلیکیشن"),
        ("Submit application", "ارسال اپلیکیشن"),
    ],
    DegreeLevel.PHD: [
        ("Research proposal", "پروپوزال پژوهشی"),
        ("Contact potential supervisor", "مکاتبه با استاد راهنما"),
    ],
}


def get_own(db: Session, user: User, application_id: int) -> Application:
    application = db.get(Application, application_id)
    if application is None or application.user_id != user.id:
        raise not_found()
    return application


def to_out(application: Application) -> ApplicationOut:
    done = sum(1 for item in application.checklist if item.is_done)
    return ApplicationOut.model_validate(application).model_copy(
        update={"checklist_done": done, "checklist_total": len(application.checklist)}
    )


def to_detail(application: Application) -> ApplicationDetailOut:
    done = sum(1 for item in application.checklist if item.is_done)
    return ApplicationDetailOut.model_validate(application).model_copy(
        update={"checklist_done": done, "checklist_total": len(application.checklist)}
    )


def apply(db: Session, application: Application, data: ApplicationIn) -> None:
    values = data.model_dump(exclude={"with_default_checklist"})
    values["portal_url"] = str(values["portal_url"]) if values["portal_url"] else None
    if values["country_code"]:
        values["country_code"] = values["country_code"].upper()

    university: University | None = None
    if data.program_id is not None:
        program = db.get(Program, data.program_id)
        if program is None:
            raise field_error("program_id", "not_found")
        university = program.university
    if data.position_id is not None:
        position = db.get(Position, data.position_id)
        if position is None:
            raise field_error("position_id", "not_found")
        university = university or position.university
        values["professor_id"] = values["professor_id"] or position.professor_id
    if data.professor_id is not None:
        professor = db.get(Professor, data.professor_id)
        if professor is None:
            raise field_error("professor_id", "not_found")
        university = university or professor.university
    if data.university_id is not None:
        university = db.get(University, data.university_id)
        if university is None:
            raise field_error("university_id", "not_found")

    if university is not None:
        values["university_id"] = university.id
        values["university_name"] = values["university_name"] or university.name
        values["country_code"] = values["country_code"] or university.country.code
    if not values["university_name"]:
        raise field_error("university_name", "missing")

    for key, value in values.items():
        setattr(application, key, value)


def add_default_checklist(application: Application, locale: str) -> None:
    labels = list(_DEFAULT_CHECKLIST["common"])
    if application.degree_level == DegreeLevel.PHD:
        labels[2:2] = _DEFAULT_CHECKLIST[DegreeLevel.PHD]
    for index, (en, fa) in enumerate(labels):
        application.checklist.append(ChecklistItem(label=fa if locale == "fa" else en, sort_order=index))


def check_document(db: Session, user: User, document_id: int | None) -> None:
    if document_id is None:
        return
    document = db.get(Document, document_id)
    if document is None or document.owner_id != user.id:
        raise field_error("document_id", "not_found")


def list_for_user(db: Session, user_id: int, status: str | None = None) -> list[Application]:
    stmt = select(Application).where(Application.user_id == user_id)
    if status:
        stmt = stmt.where(Application.status == status)
    return list(db.scalars(stmt.order_by(Application.deadline.is_(None), Application.deadline, Application.id)))
