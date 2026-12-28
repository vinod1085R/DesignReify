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
CENT = Decimal("0.01")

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
    subtotal = sum((item.amount for item in payload.line_items), Decimal("0.00")).quantize(CENT, rounding=ROUND_HALF_UP)
    cgst = sgst = igst = Decimal("0.00")
    if payload.document_type in ("GST_INVOICE", "PERFORMANCE_INVOICE"):
        cgst = (subtotal * Decimal("0.09")).quantize(CENT, rounding=ROUND_HALF_UP)
        sgst = (subtotal * Decimal("0.09")).quantize(CENT, rounding=ROUND_HALF_UP)
        rate = Decimal("18.00")
    elif payload.document_type == "IGST_INVOICE":
        igst = (subtotal * Decimal("0.18")).quantize(CENT, rounding=ROUND_HALF_UP)
        rate = Decimal("18.00")
    else:
        rate = Decimal("0.00")
    tax = cgst + sgst + igst
    values = payload.model_dump(exclude={"line_items"})
    doc = BillingDocument(**values, line_items=[item.model_dump(mode="json") for item in payload.line_items],
        subtotal=subtotal, tax_rate=rate, tax_amount=tax, cgst_amount=cgst, sgst_amount=sgst,
        igst_amount=igst, total_amount=subtotal + tax, document_number=next_number(db, payload.document_type))
    db.add(doc)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=409, detail="Unable to reserve the document number. Refresh and retry.")
    db.refresh(doc)
    return doc


@router.patch("/documents/{document_id}", response_model=BillingDocumentResponse)
def update_document(document_id: uuid.UUID, payload: BillingDocumentCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "billing.edit")
    doc = db.get(BillingDocument, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Billing document not found.")
    if payload.project_id and db.get(Project, payload.project_id) is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    subtotal = sum((item.amount for item in payload.line_items), Decimal("0.00")).quantize(CENT, rounding=ROUND_HALF_UP)
    cgst = sgst = igst = Decimal("0.00")
    if payload.document_type in ("GST_INVOICE", "PERFORMANCE_INVOICE"):
        cgst = (subtotal * Decimal("0.09")).quantize(CENT, rounding=ROUND_HALF_UP)
        sgst = (subtotal * Decimal("0.09")).quantize(CENT, rounding=ROUND_HALF_UP)
        rate = Decimal("18.00")
    elif payload.document_type == "IGST_INVOICE":
        igst = (subtotal * Decimal("0.18")).quantize(CENT, rounding=ROUND_HALF_UP)
        rate = Decimal("18.00")
    else:
        rate = Decimal("0.00")
    for key, value in payload.model_dump(exclude={"line_items"}).items():
        setattr(doc, key, value)
    doc.line_items = [item.model_dump(mode="json") for item in payload.line_items]
    doc.subtotal = subtotal
    doc.tax_rate = rate
    doc.tax_amount = cgst + sgst + igst
    doc.cgst_amount = cgst
    doc.sgst_amount = sgst
    doc.igst_amount = igst
    doc.total_amount = subtotal + cgst + sgst + igst
    db.commit()
    db.refresh(doc)
    return doc


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    require(db, user, "billing.delete")
    doc = db.get(BillingDocument, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Billing document not found.")
    db.delete(doc)
    db.commit()
    return None
