from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select

from .auth import CurrentUser
from .database import Database
from .exports import ExportFormat, download
from .models import Summary
from .notebooks import owned_book
from .schemas import SummaryCreate, SummaryOut, SummaryUpdate

router = APIRouter(prefix="/api/summaries", tags=["Summaries"])


def owned_summary(summary_id: int, user: CurrentUser, db: Database) -> Summary:
    summary = db.scalar(
        select(Summary).where(Summary.id == summary_id, Summary.user_id == user.id)
    )
    if summary is None:
        raise HTTPException(404, "Summary not found.")
    return summary


OwnedSummary = Annotated[Summary, Depends(owned_summary)]


@router.get("", response_model=list[SummaryOut])
def list_summaries(
    user: CurrentUser, db: Database,
    limit: Annotated[int | None, Query(ge=1, le=100)] = None,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    return db.scalars(
        select(Summary).where(Summary.user_id == user.id)
        .order_by(Summary.updated_at.desc(), Summary.id.desc())
        .offset(offset).limit(limit)
    ).all()


@router.post("", status_code=201, response_model=SummaryOut)
def create_summary(data: SummaryCreate, user: CurrentUser, db: Database):
    if data.notebook_id is not None:
        owned_book(data.notebook_id, user, db)
        if data.source_type != "notebook":
            raise HTTPException(422, "Only notebook summaries can link to a notebook.")
    summary = Summary(user_id=user.id, **data.model_dump())
    db.add(summary)
    db.commit()
    return summary


@router.post("/export/{format}")
def export_preview(format: ExportFormat, data: SummaryCreate, _user: CurrentUser):
    return download(data, format)


@router.get("/{summary_id}/export/{format}")
def export_saved(format: ExportFormat, summary: OwnedSummary):
    return download(SummaryOut.model_validate(summary), format)


@router.get("/{summary_id}", response_model=SummaryOut)
def get_summary(summary: OwnedSummary):
    return summary


@router.patch("/{summary_id}", response_model=SummaryOut)
def update_summary(data: SummaryUpdate, summary: OwnedSummary, db: Database):
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(summary, field, value)
    db.commit()
    return summary


@router.delete("/{summary_id}", status_code=204)
def delete_summary(summary: OwnedSummary, db: Database):
    db.delete(summary)
    db.commit()
