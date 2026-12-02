"""Module 12 — Relances automatiques des confirmations externes."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.audit import Confirmation
from app.models.auth_token import OutboxEmail
from app.services.audit_service import journaliser

DELAI_RELANCE_JOURS = 7


def _now(maintenant: datetime | None) -> datetime:
    return maintenant or datetime.now(timezone.utc)


def _date_ref(c: Confirmation):
    ref = c.derniere_relance_at or c.created_at
    if ref is None:
        return None
    return ref.date() if hasattr(ref, "date") else ref


def relances_dues(db: Session, mission_id: int, maintenant: datetime | None = None) -> list[dict]:
    """Confirmations envoyées/relancées sans réponse depuis >= DELAI_RELANCE_JOURS jours."""
    now = _now(maintenant)
    today = now.date() if hasattr(now, "date") else now
    dues: list[dict] = []
    confs = (db.query(Confirmation).filter_by(mission_id=mission_id)
             .filter(Confirmation.statut.in_(["envoyee", "relancee"]))
             .order_by(Confirmation.id).all())
    for c in confs:
        ref = _date_ref(c)
        if ref is None:
            continue
        jours = (today - ref).days
        if jours >= DELAI_RELANCE_JOURS:
            dues.append({"id": c.id, "tiers": c.tiers, "type_tiers": c.type_tiers,
                         "jours_sans_reponse": jours, "nb_relances": c.nb_relances or 0,
                         "confirmation": c})
    return dues


def relancer_automatiquement(db: Session, mission_id: int, user_id: int,
                             maintenant: datetime | None = None) -> list[Confirmation]:
    """Relance toutes les confirmations dues : compteur, statut, e-mail outbox, journal."""
    now = _now(maintenant)
    relancees: list[Confirmation] = []
    for item in relances_dues(db, mission_id, maintenant=now):
        c: Confirmation = item["confirmation"]
        c.nb_relances = (c.nb_relances or 0) + 1
        c.derniere_relance_at = now.replace(tzinfo=None) if getattr(now, "tzinfo", None) else now
        c.statut = "relancee"
        db.add(OutboxEmail(
            destinataire=c.tiers,
            sujet="Relance — demande de confirmation en attente de réponse",
            corps=(f"Bonjour,\n\nNous vous relançons au sujet de notre demande de confirmation "
                   f"({c.type_tiers}) restée sans réponse depuis {item['jours_sans_reponse']} jours. "
                   f"Merci de bien vouloir nous retourner la confirmation demandée dans les meilleurs délais.\n\n"
                   f"Cordialement,\nLe cabinet d'audit"),
        ))
        journaliser(db, user_id=user_id, action="confirmation.relance_auto", objet="mission",
                    detail=f"{c.id}:{c.tiers}")
        relancees.append(c)
    db.commit()
    return relancees
