"""Jeu de démonstration riche — AXIOME (démo uniquement, idempotent).

Remplit la mission n°1 « CAC Alpha SAS — exercice 2025 » pour que la
validation visuelle Phase 2 teste le design « en charge » :
5 risques (matrice 5x5 remplie, score max 20), 5 documents, une équipe
de 3 personnes, 3 jalons dans les 30 jours, 2 conclusions de cycle
(dont 1 anomalie pour ARIANA) et une date de clôture.

Usage :  python -m app.db.seed_demo_riche
  (après `python -m app.db.init_db && python -m app.db.seed_data`)

Ne modifie pas `seed_data.py` et ne touche à aucune donnée existante :
chaque ligne n'est créée que si elle n'existe pas déjà. Base SQLite
de démo locale uniquement (`backend/axiome.db`, non suivie par Git).
"""
from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.db.seed_data import seed as seed_base
from app.models.audit import Document, RiskItem
from app.models.client import Client
from app.models.conclusion import CycleConclusion
from app.models.mission import Mission
from app.models.planification import AffectationEquipe, Jalon, PlanMission
from app.models.user import User

MISSION_INTITULE = "CAC Alpha SAS — exercice 2025"

RISQUES = [
    # libelle, categorie, probabilite, impact
    ("Écart de trésorerie non justifié", "fraude", 5, 4),   # score 20, critique
    ("Emprunts : covenants non suivis", "controle", 4, 4),  # score 16, élevé
    ("Cut-off ventes en fin d'exercice", "inherent", 3, 3),  # score 9, modéré
    ("Retard de confirmation bancaire", "controle", 5, 2),  # score 10
    ("Archivage GED incomplet", "inherent", 2, 2),          # score 4, faible
]

DOCUMENTS = [
    # nom, type_doc, cycle_code, taille (octets), chemin factice
    ("Balance générale 2025.pdf", "balance", "TRESORERIE", 184_320, "demo/balance-2025.pdf"),
    ("Relevés bancaires décembre.pdf", "releve", "TRESORERIE", 96_400, "demo/releves-bancaires-decembre.pdf"),
    ("Contrats d'emprunt.pdf", "contrat", "EMPRUNTS", 210_000, "demo/contrats-emprunt.pdf"),
    ("Grand livre 2025.xlsx", "balance", "", 512_000, "demo/grand-livre-2025.xlsx"),
    ("Lettre d'affirmation.pdf", "lettre", "", 48_200, "demo/lettre-affirmation.pdf"),
]

EQUIPE = [
    # email, role_mission, heures_estimees
    ("auditeur@axiome.app", "chef de mission", 120.0),
    ("collab1@axiome.app", "collaboratrice", 80.0),
    ("collab2@axiome.app", "collaborateur", 60.0),
]

JALONS = [
    # libelle, echeance, statut
    ("Revue des contrôles Trésorerie", date(2026, 12, 10), "a_faire"),
    ("Circularisation banques", date(2026, 12, 18), "a_faire"),
    ("Projet de rapport", date(2027, 1, 5), "a_faire"),
]

CONCLUSIONS = [
    # cycle_code, statut, anomalie, conclusion
    ("TRESORERIE", "finalise", False, "Cycle Trésorerie finalisé sans anomalie."),
    ("EMPRUNTS", "en_cours", True, "Anomalie : covenants d'emprunt non suivis, à confirmer."),
]


def _mission_alpha(db: Session) -> Mission:
    mission = db.query(Mission).filter_by(intitule=MISSION_INTITULE).first()
    if mission is None:
        client = db.query(Client).filter_by(raison_sociale="Alpha SAS").first()
        if client is not None:
            mission = db.query(Mission).filter_by(client_id=client.id).order_by(Mission.id).first()
    if mission is None:
        raise RuntimeError("Mission de démo introuvable : lancez d'abord `python -m app.db.seed_data`.")
    return mission


def seed_riche() -> dict:
    seed_base()  # garantit le jeu de base (idempotent) avant d'enrichir
    db = SessionLocal()
    try:
        mission = _mission_alpha(db)
        auditeur = db.query(User).filter_by(email="auditeur@axiome.app").first()

        if mission.date_cloture is None:
            mission.date_cloture = date(2027, 1, 30)

        for libelle, categorie, proba, impact in RISQUES:
            if not db.query(RiskItem).filter_by(mission_id=mission.id, libelle=libelle).first():
                db.add(RiskItem(mission_id=mission.id, libelle=libelle,
                                categorie=categorie, probabilite=proba, impact=impact))

        for nom, type_doc, cycle_code, taille, chemin in DOCUMENTS:
            if not db.query(Document).filter_by(mission_id=mission.id, nom=nom).first():
                db.add(Document(mission_id=mission.id, nom=nom, chemin=chemin,
                                type_doc=type_doc, taille=taille, cycle_code=cycle_code,
                                uploaded_by=auditeur.id if auditeur else None))

        plan = db.query(PlanMission).filter_by(mission_id=mission.id).first()
        if not plan:
            plan = PlanMission(mission_id=mission.id, date_debut=date(2026, 1, 5),
                               date_fin=date(2027, 1, 30), approche="substantive",
                               honoraires=18_000.0, devise="EUR")
            db.add(plan)
            db.flush()

        for libelle, echeance, statut in JALONS:
            if not db.query(Jalon).filter_by(plan_id=plan.id, libelle=libelle).first():
                db.add(Jalon(plan_id=plan.id, libelle=libelle, echeance=echeance, statut=statut))

        for email, role_mission, heures in EQUIPE:
            user = db.query(User).filter_by(email=email).first()
            if user and not db.query(AffectationEquipe).filter_by(plan_id=plan.id, user_id=user.id).first():
                db.add(AffectationEquipe(plan_id=plan.id, user_id=user.id,
                                         role_mission=role_mission, heures_estimees=heures))

        for cycle_code, statut, anomalie, conclusion in CONCLUSIONS:
            if not db.query(CycleConclusion).filter_by(mission_id=mission.id, cycle_code=cycle_code).first():
                db.add(CycleConclusion(mission_id=mission.id, cycle_code=cycle_code,
                                       statut=statut, anomalie=anomalie, conclusion=conclusion))

        db.commit()

        recap = {
            "mission_id": mission.id,
            "nb_risques": db.query(RiskItem).filter_by(mission_id=mission.id).count(),
            "score_max": max((r.score for r in db.query(RiskItem).filter_by(mission_id=mission.id).all()), default=0),
            "nb_documents": db.query(Document).filter_by(mission_id=mission.id).count(),
            "nb_equipe": db.query(AffectationEquipe).filter_by(plan_id=plan.id).count(),
            "nb_jalons": db.query(Jalon).filter_by(plan_id=plan.id).count(),
            "nb_anomalies": db.query(CycleConclusion).filter_by(mission_id=mission.id, anomalie=True).count(),
        }
        print("[seed_demo_riche] OK — mission %(mission_id)s : %(nb_risques)s risques "
              "(score max %(score_max)s), %(nb_documents)s documents, %(nb_equipe)s équipiers, "
              "%(nb_jalons)s jalons, %(nb_anomalies)s anomalie(s)." % recap)
        print("  Attendu : 5 risques / score max 20, 5 documents, 3 équipiers, 3 jalons, 1 anomalie.")
        return recap
    finally:
        db.close()


if __name__ == "__main__":
    seed_riche()
