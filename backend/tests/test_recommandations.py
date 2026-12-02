"""Module 24 — recommandations : CRUD, statuts."""
from __future__ import annotations

from tests._helpers import admin_headers, mission_cycle


def test_crud_complet(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    r = client.post(f"/missions/{mid}/recommandations", headers=h,
                    json={"constat": "Pas de revue", "recommandation": "Mettre en place une revue",
                          "priorite": "haute", "responsable": "Alice", "echeance": "2026-06-30",
                          "plan_action": "Procédure mensuelle"})
    assert r.status_code == 201, r.text
    rec = r.json()
    assert rec["statut"] == "ouverte" and rec["priorite"] == "haute" and rec["echeance"] == "2026-06-30"
    rid = rec["id"]
    lst = client.get(f"/missions/{mid}/recommandations", headers=h).json()
    assert len(lst) == 1 and lst[0]["id"] == rid
    r = client.put(f"/missions/{mid}/recommandations/{rid}", headers=h,
                   json={"constat": "Constat maj", "recommandation": "Reco maj", "responsable": "Bob"})
    assert r.status_code == 200 and r.json()["constat"] == "Constat maj" and r.json()["statut"] == "ouverte"
    r = client.patch(f"/missions/{mid}/recommandations/{rid}/statut", headers=h, json={"statut": "en_cours"})
    assert r.status_code == 200 and r.json()["statut"] == "en_cours"
    r = client.delete(f"/missions/{mid}/recommandations/{rid}", headers=h)
    assert r.status_code == 204
    assert client.get(f"/missions/{mid}/recommandations", headers=h).json() == []


def test_statut_invalide_422(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    rid = client.post(f"/missions/{mid}/recommandations", headers=h,
                      json={"constat": "C", "recommandation": "R"}).json()["id"]
    r = client.patch(f"/missions/{mid}/recommandations/{rid}/statut", headers=h, json={"statut": "bidon"})
    assert r.status_code == 422


def test_mission_inexistante_404(client, db_session):
    h = admin_headers(client)
    assert client.get("/missions/999999/recommandations", headers=h).status_code == 404
    assert client.post("/missions/999999/recommandations", headers=h,
                       json={"constat": "C", "recommandation": "R"}).status_code == 404


def test_champs_requis(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    assert client.post(f"/missions/{mid}/recommandations", headers=h, json={"constat": "C"}).status_code == 422
