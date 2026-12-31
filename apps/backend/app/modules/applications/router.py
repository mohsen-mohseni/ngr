from fastapi import APIRouter

from app.core.deps import DB, StudentUser
from app.core.enums import ApplicationStatus
from app.core.errors import field_error, not_found
from app.modules.academic.models import Professor
from app.modules.applications import service
from app.modules.applications.models import Application, ChecklistItem, SupervisorContact
from app.modules.applications.schemas import (
    ApplicationCreateIn,
    ApplicationDetailOut,
    ApplicationIn,
    ApplicationOut,
    ChecklistItemIn,
    ChecklistItemOut,
    ChecklistItemPatch,
    ContactIn,
    ContactOut,
)

router = APIRouter(prefix="/me/applications", tags=["applications"])


@router.get("", response_model=list[ApplicationOut])
def list_applications(db: DB, user: StudentUser, status: ApplicationStatus | None = None) -> list[ApplicationOut]:
    return [service.to_out(a) for a in service.list_for_user(db, user.id, status)]


@router.post("", response_model=ApplicationDetailOut, status_code=201)
def create_application(data: ApplicationCreateIn, db: DB, user: StudentUser) -> ApplicationDetailOut:
    application = Application(user_id=user.id)
    service.apply(db, application, data)
    if data.with_default_checklist:
        service.add_default_checklist(application, user.locale)
    db.add(application)
    db.commit()
    db.refresh(application)
    return service.to_detail(application)


@router.get("/{application_id}", response_model=ApplicationDetailOut)
def get_application(application_id: int, db: DB, user: StudentUser) -> ApplicationDetailOut:
    return service.to_detail(service.get_own(db, user, application_id))


@router.put("/{application_id}", response_model=ApplicationDetailOut)
def update_application(application_id: int, data: ApplicationIn, db: DB, user: StudentUser) -> ApplicationDetailOut:
    application = service.get_own(db, user, application_id)
    service.apply(db, application, data)
    db.commit()
    db.refresh(application)
    return service.to_detail(application)


@router.delete("/{application_id}", status_code=204)
def delete_application(application_id: int, db: DB, user: StudentUser) -> None:
    db.delete(service.get_own(db, user, application_id))
    db.commit()


# ---------------------------------------------------------------- checklist


def _checklist_item(application: Application, item_id: int) -> ChecklistItem:
    item = next((i for i in application.checklist if i.id == item_id), None)
    if item is None:
        raise not_found()
    return item


@router.post("/{application_id}/checklist", response_model=ChecklistItemOut, status_code=201)
def add_checklist_item(application_id: int, data: ChecklistItemIn, db: DB, user: StudentUser) -> ChecklistItem:
    application = service.get_own(db, user, application_id)
    service.check_document(db, user, data.document_id)
    next_order = max((i.sort_order for i in application.checklist), default=-1) + 1
    item = ChecklistItem(**data.model_dump(), sort_order=next_order)
    application.checklist.append(item)
    db.commit()
    return item


@router.patch("/{application_id}/checklist/{item_id}", response_model=ChecklistItemOut)
def update_checklist_item(
    application_id: int, item_id: int, data: ChecklistItemPatch, db: DB, user: StudentUser
) -> ChecklistItem:
    item = _checklist_item(service.get_own(db, user, application_id), item_id)
    changes = data.model_dump(exclude_unset=True)
    if "document_id" in changes:
        service.check_document(db, user, changes["document_id"])
    for key, value in changes.items():
        if key in ("label", "is_done", "sort_order") and value is None:
            continue
        setattr(item, key, value)
    db.commit()
    return item


@router.delete("/{application_id}/checklist/{item_id}", status_code=204)
def delete_checklist_item(application_id: int, item_id: int, db: DB, user: StudentUser) -> None:
    application = service.get_own(db, user, application_id)
    application.checklist.remove(_checklist_item(application, item_id))
    db.commit()


# ---------------------------------------------------------------- supervisor contacts


def _contact(application: Application, contact_id: int) -> SupervisorContact:
    contact = next((c for c in application.contacts if c.id == contact_id), None)
    if contact is None:
        raise not_found()
    return contact


def _check_professor(db: DB, professor_id: int | None) -> None:
    if professor_id is not None and db.get(Professor, professor_id) is None:
        raise field_error("professor_id", "not_found")


@router.post("/{application_id}/contacts", response_model=ContactOut, status_code=201)
def add_contact(application_id: int, data: ContactIn, db: DB, user: StudentUser) -> SupervisorContact:
    application = service.get_own(db, user, application_id)
    _check_professor(db, data.professor_id)
    contact = SupervisorContact(**data.model_dump())
    application.contacts.append(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.put("/{application_id}/contacts/{contact_id}", response_model=ContactOut)
def update_contact(
    application_id: int, contact_id: int, data: ContactIn, db: DB, user: StudentUser
) -> SupervisorContact:
    contact = _contact(service.get_own(db, user, application_id), contact_id)
    _check_professor(db, data.professor_id)
    for key, value in data.model_dump().items():
        setattr(contact, key, value)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/{application_id}/contacts/{contact_id}", status_code=204)
def delete_contact(application_id: int, contact_id: int, db: DB, user: StudentUser) -> None:
    application = service.get_own(db, user, application_id)
    application.contacts.remove(_contact(application, contact_id))
    db.commit()
