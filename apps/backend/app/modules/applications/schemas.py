from datetime import date

from pydantic import BaseModel, EmailStr, Field, HttpUrl

from app.core.enums import ApplicationStatus, ContactChannel, ContactStatus, DegreeLevel, FundingStatus
from app.core.schemas import ORMModel, TrimmedStr, UTCDateTime
from app.modules.academic.schemas import ProfessorRef, UniversityRef


class _ProgramRef(ORMModel):
    id: int
    slug: str
    name: str


class _PositionRef(ORMModel):
    id: int
    slug: str
    title: str


class ChecklistItemOut(ORMModel):
    id: int
    label: str
    is_done: bool
    due_date: date | None
    document_id: int | None
    sort_order: int


class ChecklistItemIn(BaseModel):
    label: TrimmedStr = Field(min_length=1, max_length=300)
    due_date: date | None = None
    document_id: int | None = None


class ChecklistItemPatch(BaseModel):
    label: TrimmedStr | None = Field(None, min_length=1, max_length=300)
    is_done: bool | None = None
    due_date: date | None = None
    document_id: int | None = None
    sort_order: int | None = None


class ContactIn(BaseModel):
    professor_id: int | None = None
    contact_name: TrimmedStr | None = Field(None, max_length=200)
    contact_email: EmailStr | None = None
    channel: ContactChannel = ContactChannel.EMAIL
    subject: TrimmedStr | None = Field(None, max_length=300)
    body: str | None = Field(None, max_length=20000)
    sent_at: UTCDateTime | None = None
    status: ContactStatus = ContactStatus.DRAFT
    follow_up_at: date | None = None
    reply_summary: str | None = Field(None, max_length=5000)


class ContactOut(ORMModel):
    id: int
    professor: ProfessorRef | None
    contact_name: str | None
    contact_email: str | None
    channel: str
    subject: str | None
    body: str | None
    sent_at: UTCDateTime | None
    status: str
    follow_up_at: date | None
    reply_summary: str | None


class ApplicationIn(BaseModel):
    title: TrimmedStr = Field(min_length=2, max_length=300)
    degree_level: DegreeLevel
    status: ApplicationStatus = ApplicationStatus.RESEARCHING
    university_name: TrimmedStr | None = Field(None, max_length=300)
    country_code: str | None = Field(None, pattern="^[A-Za-z]{2}$")
    university_id: int | None = None
    program_id: int | None = None
    position_id: int | None = None
    professor_id: int | None = None
    deadline: date | None = None
    submitted_at: date | None = None
    interview_at: UTCDateTime | None = None
    decision_at: date | None = None
    funding_status: FundingStatus | None = None
    funding_note: TrimmedStr | None = Field(None, max_length=500)
    portal_url: HttpUrl | None = None
    notes: str | None = Field(None, max_length=20000)
    priority: int = Field(2, ge=1, le=3)


class ApplicationCreateIn(ApplicationIn):
    with_default_checklist: bool = True


class ApplicationOut(ORMModel):
    id: int
    title: str
    degree_level: str
    status: str
    university_name: str | None
    country_code: str | None
    university: UniversityRef | None
    program: _ProgramRef | None
    position: _PositionRef | None
    professor: ProfessorRef | None
    deadline: date | None
    submitted_at: date | None
    interview_at: UTCDateTime | None
    decision_at: date | None
    funding_status: str | None
    funding_note: str | None
    portal_url: str | None
    notes: str | None
    priority: int
    checklist_done: int = 0
    checklist_total: int = 0
    created_at: UTCDateTime
    updated_at: UTCDateTime


class ApplicationDetailOut(ApplicationOut):
    checklist: list[ChecklistItemOut]
    contacts: list[ContactOut]
