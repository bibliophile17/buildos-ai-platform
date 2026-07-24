from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.models import Document, User
from app.services.knowledge import chunk_text, retrieve_relevant_chunks

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


class DocumentResponse(BaseModel):
    id: str
    filename: str
    chunks: list[str]

    class Config:
        from_attributes = True


class QueryRequest(BaseModel):
    query: str


class QueryResponse(BaseModel):
    query: str
    matches: list[str]


@router.get("", response_model=list[DocumentResponse])
async def list_documents(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Document).where(Document.owner_id == user.id))
    return result.scalars().all()


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    """Accepts .txt / .md / .csv directly. (PDF/DOCX parsing can be added later
    behind the same endpoint without changing the frontend contract.)"""
    if not file.filename.lower().endswith((".txt", ".md", ".csv")):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only .txt, .md, .csv supported in this build")

    raw = (await file.read()).decode("utf-8", errors="ignore")
    doc = Document(owner_id=user.id, filename=file.filename, content=raw, chunks=chunk_text(raw))
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.id == document_id, Document.owner_id == user.id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    await db.delete(doc)
    await db.commit()


@router.post("/query", response_model=QueryResponse)
async def query_knowledge(
    payload: QueryRequest, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.owner_id == user.id))
    docs = result.scalars().all()
    all_chunks = [c for doc in docs for c in doc.chunks]
    matches = retrieve_relevant_chunks(payload.query, all_chunks, top_k=3)
    return QueryResponse(query=payload.query, matches=matches)
