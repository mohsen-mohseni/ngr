from fastapi import APIRouter
from sqlalchemy import select

from app.core.deps import DB, StudentUser
from app.core.errors import field_error, not_found
from app.modules.documents.models import Document
from app.modules.profiles import service
from app.modules.profiles.models import Education, TestScore
from app.modules.profiles.schemas import (
    EducationIn,
    EducationOut,
    ProfileIn,
    ProfileOut,
    TestScoreIn,
    TestScoreOut,
)

router = APIRouter(prefix="/me", tags=["profile"])


@router.get("/profile", response_model=ProfileOut)
def get_profile(db: DB, user: StudentUser) -> ProfileOut:
    return service.profile_out(db, user.id)


@router.put("/profile", response_model=ProfileOut)
def update_profile(data: ProfileIn, db: DB, user: StudentUser) -> ProfileOut:
    if data.cv_document_id is not None:
        document = db.get(Document, data.cv_document_id)
        if document is None or document.owner_id != user.id:
            raise field_error("cv_document_id", "not_found")
    profile = service.get_or_create_profile(db, user)
    values = data.model_dump()
    for url_field in ("linkedin_url", "website_url"):
        values[url_field] = str(values[url_field]) if values[url_field] else None
    for field, value in values.items():
        setattr(profile, field, value)
    db.commit()
    return service.profile_out(db, user.id)


def _own[T: (Education, TestScore)](db: DB, model: type[T], item_id: int, user_id: int) -> T:
    item = db.get(model, item_id)
    if item is None or item.user_id != user_id:
        raise not_found()
    return item


@router.get("/educations", response_model=list[EducationOut])
def list_educations(db: DB, user: StudentUser) -> list[Education]:
    return list(db.scalars(select(Education).where(Education.user_id == user.id).order_by(Education.start_year.desc())))


@router.post("/educations", response_model=EducationOut, status_code=201)
def create_education(data: EducationIn, db: DB, user: StudentUser) -> Education:
    education = Education(user_id=user.id, **data.model_dump())
    db.add(education)
    db.commit()
    return education


@router.put("/educations/{item_id}", response_model=EducationOut)
def update_education(item_id: int, data: EducationIn, db: DB, user: StudentUser) -> Education:
    education = _own(db, Education, item_id, user.id)
    for field, value in data.model_dump().items():
        setattr(education, field, value)
    db.commit()
    return education


@router.delete("/educations/{item_id}", status_code=204)
def delete_education(item_id: int, db: DB, user: StudentUser) -> None:
    db.delete(_own(db, Education, item_id, user.id))
    db.commit()


@router.get("/test-scores", response_model=list[TestScoreOut])
def list_test_scores(db: DB, user: StudentUser) -> list[TestScore]:
    return list(db.scalars(select(TestScore).where(TestScore.user_id == user.id).order_by(TestScore.id)))


@router.post("/test-scores", response_model=TestScoreOut, status_code=201)
def create_test_score(data: TestScoreIn, db: DB, user: StudentUser) -> TestScore:
    score = TestScore(user_id=user.id, **data.model_dump())
    db.add(score)
    db.commit()
    return score


@router.put("/test-scores/{item_id}", response_model=TestScoreOut)
def update_test_score(item_id: int, data: TestScoreIn, db: DB, user: StudentUser) -> TestScore:
    score = _own(db, TestScore, item_id, user.id)
    for field, value in data.model_dump().items():
        setattr(score, field, value)
    db.commit()
    return score


@router.delete("/test-scores/{item_id}", status_code=204)
def delete_test_score(item_id: int, db: DB, user: StudentUser) -> None:
    db.delete(_own(db, TestScore, item_id, user.id))
    db.commit()
