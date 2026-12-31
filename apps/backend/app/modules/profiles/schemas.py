from datetime import date

from pydantic import BaseModel, Field, HttpUrl, field_validator

from app.core.enums import DegreeLevel, LanguageTest
from app.core.schemas import ORMModel, TrimmedStr


def _upper_codes(values: list[str]) -> list[str]:
    cleaned = []
    for v in values:
        code = v.strip().upper()
        if len(code) != 2 or not code.isalpha():
            raise ValueError("invalid_country_code")
        if code not in cleaned:
            cleaned.append(code)
    return cleaned


class ProfileIn(BaseModel):
    country_of_residence: str | None = Field(None, min_length=2, max_length=2)
    city: TrimmedStr | None = Field(None, max_length=120)
    date_of_birth: date | None = None
    target_degree: DegreeLevel | None = None
    target_countries: list[str] = Field(default_factory=list, max_length=30)
    target_intake: TrimmedStr | None = Field(None, max_length=50)
    research_interests: str | None = Field(None, max_length=5000)
    career_goals: str | None = Field(None, max_length=5000)
    linkedin_url: HttpUrl | None = None
    website_url: HttpUrl | None = None
    cv_document_id: int | None = None

    _codes = field_validator("target_countries")(_upper_codes)

    @field_validator("country_of_residence")
    @classmethod
    def _upper(cls, v: str | None) -> str | None:
        return v.upper() if v else v


class ProfileOut(BaseModel):
    country_of_residence: str | None = None
    city: str | None = None
    date_of_birth: date | None = None
    target_degree: str | None = None
    target_countries: list[str] = []
    target_intake: str | None = None
    research_interests: str | None = None
    career_goals: str | None = None
    linkedin_url: str | None = None
    website_url: str | None = None
    cv_document_id: int | None = None
    is_complete: bool = False


class EducationIn(BaseModel):
    degree_level: DegreeLevel
    institution: TrimmedStr = Field(min_length=2, max_length=255)
    country_code: str | None = Field(None, min_length=2, max_length=2)
    field_of_study: TrimmedStr = Field(min_length=2, max_length=255)
    gpa: TrimmedStr | None = Field(None, max_length=20)
    gpa_scale: TrimmedStr | None = Field(None, max_length=20)
    start_year: int | None = Field(None, ge=1950, le=2100)
    end_year: int | None = Field(None, ge=1950, le=2100)
    is_current: bool = False
    thesis_title: TrimmedStr | None = Field(None, max_length=500)


class EducationOut(ORMModel):
    id: int
    degree_level: str
    institution: str
    country_code: str | None
    field_of_study: str
    gpa: str | None
    gpa_scale: str | None
    start_year: int | None
    end_year: int | None
    is_current: bool
    thesis_title: str | None


class TestScoreIn(BaseModel):
    test: LanguageTest
    overall: TrimmedStr = Field(min_length=1, max_length=20)
    sub_scores: dict[str, str] | None = None
    test_date: date | None = None
    is_planned: bool = False


class TestScoreOut(ORMModel):
    __test__ = False

    id: int
    test: str
    overall: str
    sub_scores: dict[str, str] | None
    test_date: date | None
    is_planned: bool
