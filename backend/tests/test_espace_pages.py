"""Endpoints /espace/* pour les nouvelles pages React."""
from __future__ import annotations

from app.core.security import hash_password
from app.models.audit import Document, RiskItem, WorkingPaper
from app.models.cabinet import Cabinet
from app.models.client import Client
from app.models.conclusion import CycleConclusion
from app.models.mission import Cycle, Mission
from app.models.user import Role, User
from tests._helpers import admin_headers


def _setup(db):
    """Admin de test (conftest) + client/mission rattachés à SON cabinet."""
    admin = db.query(User).filter_by(email="admin@axiome.io").first()
    cli = Client(cabinet_id=admin.cabinet_id, raison_sociale="Recherche Unique SARL", pays="France")
    db.add(cli); db.flush()
    m = Mission(client_id=cli.id, intitule="Mission Recherche Unique", exercice="2025", referentiel="PCG_FR")
    db.add(m); db.flush()
    cy = Cycle(mission_id=m.id, code="VENTES", libelle="Ventes"); db.add(cy); db.flush()
    db.add(WorkingPaper(cycle_id=cy.id, reference="V-1", titre="Feuille ventes", statut="en_cours"))
    db.add(Document(mission_id=m.id, nom="preuve_recherche.pdf", type_doc="pdf", taille=123, version=1))
    db.add(RiskItem(mission_id=m.id, libelle="Risque page", categorie="fraude", probabilite=4, impact=4))
    db.add(CycleConclusion(mission_id=m.id, cycle_code="VENTES", conclusion="OK", anomalie=True, statut="finalise"))
    db.commit()
    return m


def test_endpoints_pages(client, db_session):
    m = _setup(db_session)
    h = admin_headers(client)
    docs = client.get("/espace/documents", headers=h)
    assert docs.status_code == 200 and any(d["nom"] == "preuve_recherche.pdf" and d["mission_id"] == m.id for d in docs.json())
    preuves = client.get("/espace/preuves", headers=h)
    assert preuves.status_code == 200 and preuves.json()[0]["reference"] == "V-1" and preuves.json()[0]["cycle"] == "VENTES"
    risques = client.get("/espace/risques", headers=h)
    assert risques.status_code == 200 and risques.json()[0]["score"] == 16 and risques.json()[0]["niveau"] == "critique"
    revues = client.get("/espace/revues", headers=h)
    assert revues.status_code == 200 and revues.json()[0]["cycle_code"] == "VENTES" and revues.json()[0]["anomalie"] is True
    rapports = client.get("/espace/rapports", headers=h)
    assert rapports.status_code == 200 and any(r["mission_id"] == m.id for r in rapports.json())
    notifs = client.get("/espace/notifications", headers=h)
    assert notifs.status_code == 200 and "items" in notifs.json() and "total" in notifs.json()
    cabinets = client.get("/espace/cabinets", headers=h)
    assert cabinets.status_code == 200 and cabinets.json()[0]["actuel"] is True


def test_recherche(client, db_session):
    _setup(db_session)
    h = admin_headers(client)
    r = client.get("/espace/recherche", headers=h, params={"q": "recherche unique"})
    assert r.status_code == 200, r.text
    data = r.json()
    assert any(c["raison_sociale"] == "Recherche Unique SARL" for c in data["clients"])
    assert any(mi["intitule"] == "Mission Recherche Unique" for mi in data["missions"])
    r = client.get("/espace/recherche", headers=h, params={"q": "preuve_recherche"})
    assert any(d["nom"] == "preuve_recherche.pdf" for d in r.json()["documents"])
    vide = client.get("/espace/recherche", headers=h, params={"q": ""}).json()
    assert vide == {"missions": [], "clients": [], "documents": []}
