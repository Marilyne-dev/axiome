"""Module 13 — scoring de fraude explicable."""
from __future__ import annotations

from app.models.balance import LigneBalance
from tests._helpers import admin_headers, mission_cycle


def test_score_avec_doublons_et_ronds(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    montants = [5000.0, 5000.0, 5000.0, 5000.0, 10000.0, 10000.0, 10000.0,
                1234.5, 987.2, 456.7, 2000.0, 3000.0]
    for i, m in enumerate(montants):
        db_session.add(LigneBalance(mission_id=mid, compte=f"6{i:02d}", solde_n=m))
    db_session.commit()
    r = client.get(f"/missions/{mid}/fraude/score", headers=h)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["score"] is not None and data["score"] > 0
    assert data["niveau"] in ("faible", "modéré", "élevé", "critique")
    assert data["facteurs"] and all(f["explication"] for f in data["facteurs"])
    assert data["anomalies"] and all(a["explication"] for a in data["anomalies"])
    assert data["n"] == len(montants)


def test_pas_de_balance_409(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    assert client.get(f"/missions/{mid}/fraude/score", headers=h).status_code == 409
