"""Module 12 — relances automatiques des confirmations."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.models.audit import Confirmation
from app.models.auth_token import OutboxEmail
from tests._helpers import admin_headers, mission_cycle


def _creer(client, h, mid, tiers="Banque X"):
    return client.post(f"/missions/{mid}/confirmations", headers=h,
                       json={"tiers": tiers, "type_tiers": "banque"}).json()["id"]


def _vieillir(db, cid, jours=10):
    c = db.get(Confirmation, cid)
    c.created_at = datetime.now(timezone.utc) - timedelta(days=jours)
    db.commit()


def test_confirmation_ancienne_due_et_relance_auto(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    cid = _creer(client, h, mid)
    _vieillir(db_session, cid, 10)
    r = client.get(f"/missions/{mid}/confirmations/relances-dues", headers=h)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["delai_jours"] == 7
    assert len(data["dues"]) == 1 and data["dues"][0]["id"] == cid and data["dues"][0]["jours_sans_reponse"] >= 7
    r = client.post(f"/missions/{mid}/confirmations/relances-automatiques", headers=h)
    assert r.status_code == 200 and r.json() == {"relancees": 1, "ids": [cid]}
    db_session.expire_all()
    c = db_session.get(Confirmation, cid)
    assert c.nb_relances == 1 and c.statut == "relancee" and c.derniere_relance_at is not None
    outbox = db_session.query(OutboxEmail).filter_by(destinataire="Banque X").all()
    assert len(outbox) == 1 and "Relance" in outbox[0].sujet
    # Juste relancée : plus due immédiatement
    assert client.get(f"/missions/{mid}/confirmations/relances-dues", headers=h).json()["dues"] == []


def test_recue_jamais_due(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    cid = _creer(client, h, mid, "Banque Y")
    _vieillir(db_session, cid, 30)
    client.post(f"/missions/{mid}/confirmations/{cid}/recue", headers=h)
    assert client.get(f"/missions/{mid}/confirmations/relances-dues", headers=h).json()["dues"] == []


def test_recente_pas_due(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    _creer(client, h, mid, "Banque Z")
    assert client.get(f"/missions/{mid}/confirmations/relances-dues", headers=h).json()["dues"] == []
    r = client.post(f"/missions/{mid}/confirmations/relances-automatiques", headers=h)
    assert r.json() == {"relancees": 0, "ids": []}
