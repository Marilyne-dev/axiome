"""Module 19 — Messagerie portail client (côté cabinet)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.core.database import get_db
from app.models.mission import Mission
from app.models.portail_message import MessagePortail
from app.models.user import User
from app.schemas.audit_phase4 import MessagePortailIn
from app.services.audit_service import journaliser

router = APIRouter(prefix="/missions/{mission_id}/messages", tags=["portail-messages"])


def _assert_mission(db: Session, mission_id: int) -> None:
    if not db.get(Mission, mission_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Mission introuvable")


def _out(db: Session, m: MessagePortail) -> dict:
    auteur = db.get(User, m.auteur_id)
    return {"id": m.id, "auteur_role": m.auteur_role,
            "auteur_nom": (auteur.nom_complet or auteur.email) if auteur else "",
            "corps": m.corps, "lu": bool(m.lu),
            "date": m.created_at.isoformat() if m.created_at else None}


@router.get("")
def lister(mission_id: int, db: Session = Depends(get_db),
           _=Depends(require_permission("mission:read"))) -> dict:
    _assert_mission(db, mission_id)
    msgs = db.query(MessagePortail).filter_by(mission_id=mission_id).order_by(MessagePortail.id.asc()).all()
    return {"messages": [_out(db, m) for m in msgs],
            "non_lus_cabinet": sum(1 for m in msgs if m.auteur_role == "client" and not m.lu),
            "non_lus_client": sum(1 for m in msgs if m.auteur_role == "cabinet" and not m.lu)}


@router.post("", status_code=status.HTTP_201_CREATED)
def creer(mission_id: int, data: MessagePortailIn, db: Session = Depends(get_db),
          user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    m = MessagePortail(mission_id=mission_id, auteur_id=user.id, auteur_role="cabinet",
                       corps=data.corps, lu=False)
    db.add(m)
    journaliser(db, user_id=user.id, action="portail.message.create", objet="mission", detail=str(mission_id))
    db.commit(); db.refresh(m)
    return _out(db, m)


@router.post("/lu")
def marquer_lus(mission_id: int, db: Session = Depends(get_db),
                user: User = Depends(require_permission("mission:write"))) -> dict:
    _assert_mission(db, mission_id)
    msgs = (db.query(MessagePortail).filter_by(mission_id=mission_id, auteur_role="client", lu=False).all())
    for m in msgs:
        m.lu = True
    journaliser(db, user_id=user.id, action="portail.messages.lus", objet="mission", detail=str(mission_id))
    db.commit()
    return {"lus": len(msgs)}
