import uuid
from decimal import Decimal, ROUND_HALF_UP
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.dependencies import get_current_user, get_db
from app.models.billing import BillingDocument
from app.models.project import Project
from app.models.user import User
from app.schemas.billing import BillingDocumentCreate, BillingDocumentResponse
from app.services.permission_service import has_permission

router = APIRouter(prefix="/api/billing", tags=["Billing"])
PREFIX = {"GST_INVOICE":"DR", "PERFORMANCE_INVOICE":"PF", "QUOTATION":"QTN", "IGST_INVOICE":"IGST", "PURCHASE_BILL":"PB"}

def require(db: Session, user: User, key: str):
    if not has_permission(db, user, key):
        raise HTTPException(status_code=403, detail="You do not have permission to perform this action.")

def next_number(db: Session, kind: str) -> str:
    prefix = PREFIX[kind]
    existing = db.scalars(select(BillingDocument.document_number).where(BillingDocument.document_type == kind)).all()
    numbers = [int(value[len(prefix):]) for value in existing if value.startswith(prefix) and value[len(prefix):].isdigit()]
    floor = 84 if kind == "GST_INVOICE" else 0
    return f"{prefix}{max(numbers, default=floor)+1:04d}"

@router.get("/documents", response_model=list[BillingDocumentResponse])
def list_documents(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "billing.view")
    return list(db.scalars(select(BillingDocument).order_by(BillingDocument.issue_date.desc(), BillingDocument.created_at.desc())).all())

@router.post("/documents", response_model=BillingDocumentResponse, status_code=status.HTTP_201_CREATED)
def create_document(payload: BillingDocumentCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "billing.create")
    if payload.project_id and db.get(Project, payload.project_id) is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    tax = (payload.subtotal * payload.tax_rate / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = payload.subtotal + tax
    doc = BillingDocument(**payload.model_dump(), document_number=next_number(db, payload.document_type), tax_amount=tax, total_amount=total)
    db.add(doc)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=409, detail="Unable to reserve the document number. Refresh and retry.")
    db.refresh(doc)
    return doc
