"""Module 24 — Recommandations / plans d'action par mission."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.core.database import get_db
from app.models.audit import Recommendation
from app.models.mission import Mission
from app.models.user import User
from app.schemas.audit_phase4 import RecommendationIn, RecommendationStatutIn
from app.services.audit_service import journaliser

router = APIRouter(prefix="/missions/{mission_id}/recommandations", tags=["recommandations"])

STATUTS_VALIDES = {"ouverte", "en_cours", "mise_en_oeuvre", "cloturee"}


def _assert_mission(db: Session, mission_id: int) -> None:
    if not db.get(Mission, mission_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable")


def _get(db: Session, mission_id: int, rec_id: int) -> Recommendation:
    r = db.get(Recommendation, rec_id)
    if not r or r.mission_id != mission_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommandation introuvable")
    return r


def _out(r: Recommendation) -> dict:
    return {
        "id": r.id, "constat": r.constat, "recommandation": r.recommandation,
        "plan_action": r.plan_action or "", "priorite": r.priorite or "normale",
        "responsable": r.responsable or "",
        "echeance": r.echeance.isoformat() if r.echeance else None,
        "statut": r.statut,
        "cree_le": r.created_at.isoformat() if r.created_at else None,
        "maj_le": r.updated_at.isoformat() if r.updated_at else None,
    }


@router.get("")
def lister(mission_id: int, db: Session = Depends(get_db),
           _=Depends(require_permission("mission:read"))) -> list[dict]:
    _assert_mission(db, mission_id)
    rows = db.query(Recommendation).filter_by(mission_id=mission_id).order_by(Recommendation.id.desc()).all()
    return [_out(r) for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def creer(mission_id: int, data: RecommendationIn, db: Session = Depends(get_db),
          user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    r = Recommendation(mission_id=mission_id, constat=data.constat, recommandation=data.recommandation,
                       plan_action=data.plan_action, priorite=data.priorite,
                       responsable=data.responsable, echeance=data.echeance, statut="ouverte")
    db.add(r)
    journaliser(db, user_id=user.id, action="recommandation.create", objet="mission", detail=str(mission_id))
    db.commit(); db.refresh(r)
    return _out(r)


@router.put("/{rec_id}")
def modifier(mission_id: int, rec_id: int, data: RecommendationIn, db: Session = Depends(get_db),
             user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    r = _get(db, mission_id, rec_id)
    r.constat = data.constat
    r.recommandation = data.recommandation
    r.plan_action = data.plan_action
    r.priorite = data.priorite
    r.responsable = data.responsable
    r.echeance = data.echeance
    journaliser(db, user_id=user.id, action="recommandation.update", objet="mission", detail=str(rec_id))
    db.commit(); db.refresh(r)
    return _out(r)


@router.patch("/{rec_id}/statut")
def changer_statut(mission_id: int, rec_id: int, data: RecommendationStatutIn,
                   db: Session = Depends(get_db),
                   user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    if data.statut not in STATUTS_VALIDES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                            f"Statut invalide (attendu : {sorted(STATUTS_VALIDES)})")
    r = _get(db, mission_id, rec_id)
    r.statut = data.statut
    journaliser(db, user_id=user.id, action="recommandation.statut", objet="mission", detail=f"{rec_id}:{data.statut}")
    db.commit(); db.refresh(r)
    return _out(r)


@router.delete("/{rec_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer(mission_id: int, rec_id: int, db: Session = Depends(get_db),
              user: User = Depends(require_permission("mission:write"))) -> None:
    _assert_mission(db, mission_id)
    r = _get(db, mission_id, rec_id)
    db.delete(r)
    journaliser(db, user_id=user.id, action="recommandation.delete", objet="mission", detail=str(rec_id))
    db.commit()
