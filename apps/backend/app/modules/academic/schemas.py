from datetime import date
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, HttpUrl

from app.core.enums import (
    AcademicTitle,
    AcceptingStudents,
    DegreeLevel,
    FundingStatus,
    FundingType,
)
from app.core.schemas import ORMModel, TrimmedStr, UTCDateTime

# ---------------------------------------------------------------- shared refs


class CountryOut(ORMModel):
    id: int
    code: str
    slug: str
    name_en: str
    name_fa: str


class ResearchFieldRef(ORMModel):
    id: int
    slug: str
    name_en: str
    name_fa: str
    parent_id: int | None


class AdminResearchFieldOut(ResearchFieldRef):
    sort_order: int = 0


class ResearchFieldOut(ResearchFieldRef):
    sort_order: int = 0
    children: list[ResearchFieldRef] = []


class UniversityRef(ORMModel):
    id: int
    slug: str
    name: str
    name_fa: str | None
    city: str | None
    country: CountryOut


class DepartmentRef(ORMModel):
    id: int
    name: str


class DepartmentOut(DepartmentRef):
    website_url: str | None


class ProfessorRef(ORMModel):
    id: int
    slug: str
    full_name: str
    title: str


class Freshness(ORMModel):
    note_fa: str | None
    source_url: str | None
    last_verified_at: UTCDateTime | None


class AdminFields(ORMModel):
    is_published: bool
    view_count: int
    created_at: UTCDateTime
    updated_at: UTCDateTime


# ---------------------------------------------------------------- universities


class UniversitySummary(Freshness):
    id: int
    slug: str
    name: str
    name_fa: str | None
    country: CountryOut
    city: str | None
    website_url: str | None
    logo_url: str | None
    ranking_note: str | None
    professor_count: int = 0
    open_position_count: int = 0
    program_count: int = 0


class UniversityDetail(UniversitySummary):
    description: str | None
    departments: list[DepartmentOut] = []


class AdminUniversityOut(UniversityDetail, AdminFields):
    pass


# ---------------------------------------------------------------- professors


class ProfessorSummary(Freshness):
    id: int
    slug: str
    full_name: str
    title: str
    university: UniversityRef
    department: DepartmentRef | None
    research_fields: list[ResearchFieldRef]
    accepting_students: str
    profile_url: str | None
    lab_url: str | None
    scholar_url: str | None
    personal_website_url: str | None
    email: str | None = None
    email_hidden: bool = False


class ProfessorDetail(ProfessorSummary):
    bio: str | None


class AdminProfessorOut(ProfessorDetail, AdminFields):
    pass


# ---------------------------------------------------------------- positions


class PositionSummary(Freshness):
    id: int
    slug: str
    title: str
    degree_level: str
    university: UniversityRef
    department: DepartmentRef | None
    professor: ProfessorRef | None
    research_fields: list[ResearchFieldRef]
    funding_status: str
    funding_type: str | None
    funding_note: str | None
    start_date: date | None
    deadline: date | None
    is_open: bool
    apply_url: str | None
    created_at: UTCDateTime


class PositionDetail(PositionSummary):
    description: str | None
    requirements: str | None


class AdminPositionOut(PositionDetail, AdminFields):
    pass


# ---------------------------------------------------------------- programs


class ProgramSummary(Freshness):
    id: int
    slug: str
    name: str
    degree_level: str
    university: UniversityRef
    department: DepartmentRef | None
    research_fields: list[ResearchFieldRef]
    language_of_instruction: str | None
    duration_months: int | None
    tuition_note: str | None
    tuition_amount: int | None
    tuition_currency: str | None
    scholarship_available: bool
    intake_note: str | None
    next_deadline: date | None
    min_gpa_note: str | None
    ielts_min: float | None
    toefl_min: int | None
    gre_required: bool | None
    apply_url: str | None


class ProgramDetail(ProgramSummary):
    description: str | None
    requirements: str | None


class AdminProgramOut(ProgramDetail, AdminFields):
    pass


# ---------------------------------------------------------------- admin inputs


class CountryIn(BaseModel):
    code: str = Field(min_length=2, max_length=2, pattern="^[A-Za-z]{2}$")
    slug: str | None = Field(None, max_length=100)
    name_en: TrimmedStr = Field(min_length=2, max_length=100)
    name_fa: TrimmedStr = Field(min_length=2, max_length=100)


class ResearchFieldIn(BaseModel):
    parent_id: int | None = None
    slug: str | None = Field(None, max_length=120)
    name_en: TrimmedStr = Field(min_length=2, max_length=150)
    name_fa: TrimmedStr = Field(min_length=2, max_length=150)
    sort_order: int = 0


class FreshnessIn(BaseModel):
    is_published: bool = True
    note_fa: str | None = None
    source_url: HttpUrl | None = None
    last_verified_at: UTCDateTime | None = None


class UniversityIn(FreshnessIn):
    slug: str | None = Field(None, max_length=160)
    name: TrimmedStr = Field(min_length=2, max_length=255)
    name_fa: TrimmedStr | None = Field(None, max_length=255)
    country_id: int
    city: TrimmedStr | None = Field(None, max_length=120)
    website_url: HttpUrl | None = None
    description: str | None = None
    logo_url: str | None = Field(None, max_length=500)
    ranking_note: TrimmedStr | None = Field(None, max_length=255)


class DepartmentIn(BaseModel):
    name: TrimmedStr = Field(min_length=2, max_length=255)
    website_url: HttpUrl | None = None


class ProfessorIn(FreshnessIn):
    slug: str | None = Field(None, max_length=160)
    full_name: TrimmedStr = Field(min_length=2, max_length=200)
    title: AcademicTitle = AcademicTitle.PROFESSOR
    university_id: int
    department_id: int | None = None
    research_field_ids: list[int] = []
    bio: str | None = None
    email: EmailStr | None = None
    email_hidden: bool = False
    accepting_students: AcceptingStudents = AcceptingStudents.UNKNOWN
    profile_url: HttpUrl | None = None
    lab_url: HttpUrl | None = None
    scholar_url: HttpUrl | None = None
    personal_website_url: HttpUrl | None = None


class PositionIn(FreshnessIn):
    slug: str | None = Field(None, max_length=200)
    title: TrimmedStr = Field(min_length=3, max_length=300)
    degree_level: DegreeLevel = DegreeLevel.PHD
    university_id: int
    department_id: int | None = None
    professor_id: int | None = None
    research_field_ids: list[int] = []
    description: str | None = None
    requirements: str | None = None
    funding_status: FundingStatus = FundingStatus.UNKNOWN
    funding_type: FundingType | None = None
    funding_note: TrimmedStr | None = Field(None, max_length=500)
    start_date: date | None = None
    deadline: date | None = None
    apply_url: HttpUrl | None = None


class ProgramIn(FreshnessIn):
    slug: str | None = Field(None, max_length=200)
    name: TrimmedStr = Field(min_length=3, max_length=300)
    degree_level: DegreeLevel = DegreeLevel.MASTER
    university_id: int
    department_id: int | None = None
    research_field_ids: list[int] = []
    description: str | None = None
    language_of_instruction: TrimmedStr | None = Field(None, max_length=100)
    duration_months: int | None = Field(None, ge=1, le=120)
    tuition_note: TrimmedStr | None = Field(None, max_length=500)
    tuition_amount: int | None = Field(None, ge=0)
    tuition_currency: str | None = Field(None, pattern="^[A-Z]{3}$")
    scholarship_available: bool = False
    intake_note: TrimmedStr | None = Field(None, max_length=255)
    next_deadline: date | None = None
    min_gpa_note: TrimmedStr | None = Field(None, max_length=255)
    ielts_min: Decimal | None = Field(None, ge=0, le=9)
    toefl_min: int | None = Field(None, ge=0, le=120)
    gre_required: bool | None = None
    requirements: str | None = None
    apply_url: HttpUrl | None = None


class ImportError_(BaseModel):
    row: int
    field: str
    message: str


class ImportResult(BaseModel):
    created: int
    updated: int
    errors: list[ImportError_]
    dry_run: bool
