"""Module 19 — messagerie portail (côté cabinet)."""
from __future__ import annotations

from app.models.portail_message import MessagePortail
from tests._helpers import admin_headers, mission_cycle


def test_post_get_compteurs_et_lu(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    # Message client simulé directement en base
    db_session.add(MessagePortail(mission_id=mid, auteur_id=999, auteur_role="client",
                                  corps="Bonjour, voici la pièce demandée", lu=False))
    db_session.commit()
    r = client.post(f"/missions/{mid}/messages", headers=h, json={"corps": "Bien reçu, merci."})
    assert r.status_code == 201, r.text
    assert r.json()["auteur_role"] == "cabinet"
    data = client.get(f"/missions/{mid}/messages", headers=h).json()
    assert len(data["messages"]) == 2
    assert data["non_lus_cabinet"] == 1 and data["non_lus_client"] == 1
    assert data["messages"][1]["auteur_nom"]  # nom de l'admin résolu
    r = client.post(f"/missions/{mid}/messages/lu", headers=h)
    assert r.status_code == 200 and r.json() == {"lus": 1}
    data = client.get(f"/missions/{mid}/messages", headers=h).json()
    assert data["non_lus_cabinet"] == 0 and data["non_lus_client"] == 1


def test_mission_inexistante_404(client, db_session):
    h = admin_headers(client)
    assert client.get("/missions/999999/messages", headers=h).status_code == 404
    assert client.post("/missions/999999/messages", headers=h, json={"corps": "x"}).status_code == 404
