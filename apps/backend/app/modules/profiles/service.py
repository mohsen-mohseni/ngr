from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.modules.auth.models import User
from app.modules.profiles.models import Education, StudentProfile, TestScore
from app.modules.profiles.schemas import EducationOut, ProfileOut, TestScoreOut


def get_or_create_profile(db: Session, user: User) -> StudentProfile:
    profile = db.get(StudentProfile, user.id)
    if profile is None:
        profile = StudentProfile(user_id=user.id, target_countries=[])
        db.add(profile)
        db.flush()
    return profile


def is_complete(db: Session, user_id: int, profile: StudentProfile | None = None) -> bool:
    """Minimum intake required before buying (decision Q5)."""
    profile = profile or db.get(StudentProfile, user_id)
    if profile is None:
        return False
    has_education = (db.scalar(select(func.count()).where(Education.user_id == user_id)) or 0) > 0
    return bool(
        profile.country_of_residence
        and profile.target_degree
        and profile.target_countries
        and (profile.research_interests or "").strip()
        and profile.cv_document_id
        and has_education
    )


def require_complete(db: Session, user: User) -> None:
    if not is_complete(db, user.id):
        raise AppError("profile_incomplete", 409)


def profile_out(db: Session, user_id: int) -> ProfileOut:
    profile = db.get(StudentProfile, user_id)
    if profile is None:
        return ProfileOut()
    data = {c: getattr(profile, c) for c in ProfileOut.model_fields if c != "is_complete"}
    data["target_countries"] = profile.target_countries or []
    return ProfileOut(**data, is_complete=is_complete(db, user_id, profile))


def student_snapshot(db: Session, user_id: int) -> tuple[ProfileOut, list[EducationOut], list[TestScoreOut]]:
    educations = db.scalars(
        select(Education).where(Education.user_id == user_id).order_by(Education.start_year.desc())
    ).all()
    scores = db.scalars(select(TestScore).where(TestScore.user_id == user_id).order_by(TestScore.id)).all()
    return (
        profile_out(db, user_id),
        [EducationOut.model_validate(e) for e in educations],
        [TestScoreOut.model_validate(s) for s in scores],
    )
