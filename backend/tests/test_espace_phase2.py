"""Phase 2 — dashboard et synthèse mission alimentés par des données réelles.

Vérifie que les échéances viennent des jalons / dates de clôture, que le KPI
« risques élevés » vient de la cartographie, que l'activité vient du journal,
et que le détail mission expose cycles / documents / équipe / anomalies réels.
"""
from __future__ import annotations

from datetime import date, timedelta

from app.core.security import hash_password
from app.models.audit import AuditLog, Document, RiskItem
from app.models.cabinet import Cabinet
from app.models.client import Client
from app.models.conclusion import CycleConclusion
from app.models.mission import Cycle, Mission
from app.models.planification import AffectationEquipe, Jalon, PlanMission
from app.models.user import Role, User


def _login(client, email, pwd="Test!2026"):
    r = client.post("/auth/login", json={"email": email, "password": pwd})
    return {"Authorization": "Bearer " + r.json()["access_token"]}


def _setup(db):
    cab = Cabinet(nom="Cabinet Phase2", quota_collaborateurs=5, quota_missions=10)
    db.add(cab); db.flush()
    u = User(email="phase2@c.fr", hashed_password=hash_password("Test!2026"),
             nom_complet="Patron Phase2", is_active=True, cabinet_id=cab.id)
    u.roles.append(db.query(Role).filter_by(code="ADMIN").first())
    db.add(u); db.flush()
    cli = Client(cabinet_id=cab.id, raison_sociale="Client Phase2", pays="France")
    db.add(cli); db.flush()
    m = Mission(client_id=cli.id, intitule="Mission Phase2", exercice="2025",
                referentiel="PCG_FR", date_cloture=date.today() + timedelta(days=5))
    db.add(m); db.flush()
    # Risques : 1 faible (1), 1 élevé (9), 1 critique (20) -> risques_eleves = 2
    db.add_all([
        RiskItem(mission_id=m.id, libelle="Petit", probabilite=1, impact=1),
        RiskItem(mission_id=m.id, libelle="Gros", probabilite=3, impact=3),
        RiskItem(mission_id=m.id, libelle="Enorme", probabilite=5, impact=4),
    ])
    # Jalons : un à venir (retenu), un passé (exclu des prochaines), un terminé (exclu)
    plan = PlanMission(mission_id=m.id); db.add(plan); db.flush()
    db.add_all([
        Jalon(plan_id=plan.id, libelle="Revue finale", echeance=date.today() + timedelta(days=10), statut="a_faire"),
        Jalon(plan_id=plan.id, libelle="Ancien jalon", echeance=date.today() - timedelta(days=3), statut="a_faire"),
        Jalon(plan_id=plan.id, libelle="Jalon clos", echeance=date.today() + timedelta(days=2), statut="termine"),
    ])
    db.add(AffectationEquipe(plan_id=plan.id, user_id=u.id, role_mission="associe", heures_estimees=4))
    # Cycle + conclusion finalisée signalée en anomalie
    cy = Cycle(mission_id=m.id, code="VENTES", libelle="Ventes"); db.add(cy); db.flush()
    db.add(CycleConclusion(mission_id=m.id, cycle_code="VENTES", conclusion="Ecarts", anomalie=True, statut="finalise"))
    db.add(Document(mission_id=m.id, nom="Facture_energie.pdf", type_doc="preuve", taille=2048))
    db.add(AuditLog(user_id=u.id, action="mission.creer", objet="mission", detail="Mission Phase2"))
    db.commit()
    return cab, u, m


def test_dashboard_donnees_reelles(client, db_session):
    _setup(db_session)
    d = client.get("/espace/dashboard", headers=_login(client, "phase2@c.fr")).json()
    assert d["kpis"]["risques_eleves"] == 2
    libelles = [e["libelle"] for e in d["echeances"]]
    assert "Revue finale" in libelles and "Clôture de la mission" in libelles
    assert "Ancien jalon" not in libelles and "Jalon clos" not in libelles
    assert d["echeances_30j"] == 2
    # Le journal contient aussi la connexion (action "login", la plus récente) :
    # on vérifie la présence de l'entrée métier, pas sa position.
    assert "mission.creer" in [a["action"] for a in d["activite"]]
    assert d["missions"][0]["categorie"] and d["missions"][0]["type_libelle"]


def test_detail_mission_synthese_reelle(client, db_session):
    _, _, m = _setup(db_session)
    d = client.get(f"/espace/missions/{m.id}", headers=_login(client, "phase2@c.fr")).json()
    assert d["cycles"][0]["avancement"] == 100 and d["cycles"][0]["conclusion_statut"] == "finalise"
    assert d["nb_anomalies"] == 1
    assert d["risque_global"] == {"niveau": "critique", "score_max": 20, "nb": 3}
    assert d["heatmap"]["matrice"][3][4] == 1  # impact 4 x probabilité 5
    assert d["documents"][0]["nom"] == "Facture_energie.pdf" and d["documents"][0]["taille"] == 2048
    assert d["equipe"][0]["nom"] == "Patron Phase2"
