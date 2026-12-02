"""Module 16 — GED : liste des dernières versions, ajout de version, historique."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.core.database import get_db
from app.models.audit import Document
from app.models.mission import Mission
from app.models.user import User
from app.services import document_service
from app.services.audit_service import journaliser

router = APIRouter(prefix="/missions/{mission_id}/documents", tags=["documents"])


def _assert_mission(db: Session, mission_id: int) -> None:
    if not db.get(Mission, mission_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable")


def _get_doc(db: Session, mission_id: int, doc_id: int) -> Document:
    d = db.get(Document, doc_id)
    if not d or d.mission_id != mission_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document introuvable")
    return d


def _date(d: Document):
    return d.created_at.isoformat() if d.created_at else None


@router.get("")
def lister(mission_id: int, db: Session = Depends(get_db),
           _=Depends(require_permission("mission:read"))) -> list[dict]:
    _assert_mission(db, mission_id)
    docs = db.query(Document).filter_by(mission_id=mission_id).all()
    groupes: dict[int, list[Document]] = {}
    for d in docs:
        groupes.setdefault(document_service.racine_de(d), []).append(d)
    out = []
    for versions in groupes.values():
        versions_sorted = sorted(versions, key=lambda x: (x.version or 1, x.id))
        derniere = versions_sorted[-1]
        out.append({"id": derniere.id, "nom": derniere.nom, "type_doc": derniere.type_doc,
                    "taille": derniere.taille, "cycle_code": derniere.cycle_code,
                    "version": derniere.version or 1, "nb_versions": len(versions_sorted),
                    "date": _date(derniere)})
    out.sort(key=lambda x: x["id"], reverse=True)
    return out


@router.post("/{doc_id}/versions", status_code=status.HTTP_201_CREATED)
def ajouter_version(mission_id: int, doc_id: int, fichier: UploadFile = File(...),
                    db: Session = Depends(get_db),
                    user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    doc = _get_doc(db, mission_id, doc_id)
    try:
        nouveau = document_service.nouvelle_version(db, doc, fichier, user.id)
    except document_service.UploadInvalide as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    journaliser(db, user_id=user.id, action="document.nouvelle_version", objet="mission", detail=str(nouveau.id))
    db.commit()
    versions = document_service.historique(db, nouveau)
    return {"id": nouveau.id, "nom": nouveau.nom, "type_doc": nouveau.type_doc,
            "taille": nouveau.taille, "cycle_code": nouveau.cycle_code,
            "version": nouveau.version, "nb_versions": len(versions), "date": _date(nouveau)}


@router.get("/{doc_id}/versions")
def historique(mission_id: int, doc_id: int, db: Session = Depends(get_db),
               _=Depends(require_permission("mission:read"))) -> list[dict]:
    _assert_mission(db, mission_id)
    doc = _get_doc(db, mission_id, doc_id)
    return [{"id": d.id, "nom": d.nom, "version": d.version or 1, "taille": d.taille,
             "date": _date(d)} for d in document_service.historique(db, doc)]
