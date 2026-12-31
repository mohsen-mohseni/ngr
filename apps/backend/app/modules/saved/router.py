from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select

from app.core.deps import DB, StudentUser
from app.core.errors import not_found
from app.core.schemas import ORMModel, UTCDateTime
from app.modules.academic.models import Position, Professor, Program
from app.modules.academic.schemas import PositionSummary, ProfessorSummary, ProgramSummary
from app.modules.academic.service import professor_summary
from app.modules.saved.models import SavedItem

router = APIRouter(prefix="/me/saved", tags=["saved"])


class SavedItemIn(BaseModel):
    professor_id: int | None = None
    position_id: int | None = None
    program_id: int | None = None
    note: str | None = Field(None, max_length=500)

    @model_validator(mode="after")
    def _exactly_one(self) -> "SavedItemIn":
        if sum(v is not None for v in (self.professor_id, self.position_id, self.program_id)) != 1:
            raise ValueError("exactly_one_target_required")
        return self


class SavedItemOut(ORMModel):
    id: int
    created_at: UTCDateTime
    note: str | None
    professor: ProfessorSummary | None = None
    position: PositionSummary | None = None
    program: ProgramSummary | None = None


def _out(item: SavedItem, viewer: StudentUser) -> SavedItemOut:
    return SavedItemOut(
        id=item.id,
        created_at=item.created_at,
        note=item.note,
        professor=professor_summary(item.professor, viewer) if item.professor else None,
        position=PositionSummary.model_validate(item.position) if item.position else None,
        program=ProgramSummary.model_validate(item.program) if item.program else None,
    )


@router.get("", response_model=list[SavedItemOut])
def list_saved(
    db: DB,
    user: StudentUser,
    type: Literal["professor", "position", "program"] | None = None,  # noqa: A002
) -> list[SavedItemOut]:
    stmt = select(SavedItem).where(SavedItem.user_id == user.id).order_by(SavedItem.id.desc())
    if type:
        stmt = stmt.where(getattr(SavedItem, f"{type}_id").is_not(None))
    return [_out(item, user) for item in db.scalars(stmt)]


@router.post("", response_model=SavedItemOut, status_code=201)
def save_item(data: SavedItemIn, db: DB, user: StudentUser) -> SavedItemOut:
    targets = {"professor_id": Professor, "position_id": Position, "program_id": Program}
    column, model = next((k, m) for k, m in targets.items() if getattr(data, k) is not None)
    target_id = getattr(data, column)
    target = db.get(model, target_id)
    if target is None or not target.is_published:
        raise not_found()

    existing = db.scalar(select(SavedItem).where(SavedItem.user_id == user.id, getattr(SavedItem, column) == target_id))
    if existing is not None:
        if data.note is not None:
            existing.note = data.note
            db.commit()
        return _out(existing, user)

    item = SavedItem(user_id=user.id, note=data.note, **{column: target_id})
    db.add(item)
    db.commit()
    db.refresh(item)
    return _out(item, user)


@router.delete("/{item_id}", status_code=204)
def delete_saved(item_id: int, db: DB, user: StudentUser) -> None:
    item = db.get(SavedItem, item_id)
    if item is None or item.user_id != user.id:
        raise not_found()
    db.delete(item)
    db.commit()
