"""Module 13 — Scoring de fraude explicable (local, déterministe, aucune IA externe)."""
from __future__ import annotations

from collections import Counter

from sqlalchemy.orm import Session

from app.models.balance import LigneBalance
from app.services.benford_service import analyse_benford, indicateurs_fraude


def _niveau(score: int) -> str:
    if score < 25:
        return "faible"
    if score < 50:
        return "modéré"
    if score < 75:
        return "élevé"
    return "critique"


def scorer(db: Session, mission_id: int) -> dict:
    lignes = db.query(LigneBalance).filter_by(mission_id=mission_id).all()
    montants = [lb.solde_n for lb in lignes if lb.solde_n]
    if not montants:
        return {"score": None, "niveau": None, "facteurs": [], "anomalies": [], "n": 0,
                "message": "Aucune balance importée."}
    n = len(montants)
    facteurs: list[dict] = []
    anomalies: list[dict] = []
    score = 0

    # Benford
    benford = analyse_benford(montants)
    if benford.get("exploitable"):
        mad = benford.get("mad", 0) or 0
        if benford.get("suspicion") or mad > 0.015:
            pts = 30
            facteurs.append({"code": "benford_ecart", "libelle": "Écart à la loi de Benford",
                             "points": pts,
                             "explication": f"MAD={mad} et conformité « {benford.get('conformite')} » : la distribution du premier chiffre s'écarte de la distribution théorique."})
            score += pts
        elif mad > 0.012:
            pts = 15
            facteurs.append({"code": "benford_ecart", "libelle": "Écart à la loi de Benford",
                             "points": pts,
                             "explication": f"MAD={mad} (conformité {benford.get('conformite')}) : écart modéré à la loi de Benford."})
            score += pts

    ind = indicateurs_fraude(montants)
    part_ronds = ind.get("part_nombres_ronds", 0) or 0
    if part_ronds >= 0.2:
        pts = 25
    elif part_ronds >= 0.1:
        pts = 15
    elif part_ronds > 0:
        pts = 5
    else:
        pts = 0
    if pts:
        facteurs.append({"code": "nombres_ronds", "libelle": "Part de nombres ronds",
                         "points": pts,
                         "explication": f"{ind.get('nombres_ronds', 0)} montants ronds (>= 1000, multiples de 1000) sur {n}, soit {round(part_ronds*100,1)} % des montants."})
        score += pts

    compte = Counter(round(abs(m), 2) for m in montants)
    doublons = {v: c for v, c in compte.items() if c >= 3}
    if doublons:
        pts = min(25, 10 + 5 * len(doublons))
        facteurs.append({"code": "montants_dupliques", "libelle": "Montants dupliqués",
                         "points": pts,
                         "explication": f"{len(doublons)} montant(s) apparaissent au moins 3 fois dans la balance."})
        score += pts
        for montant, nb in sorted(doublons.items(), key=lambda x: (-x[1], -x[0]))[:10]:
            anomalies.append({"type": "montant_duplique",
                              "detail": f"Montant {montant} répété {nb} fois",
                              "explication": "La répétition fréquente d'un même montant peut signaler des écritures artificielles ou dupliquées.",
                              "montant": montant})
    elif ind.get("nb_montants_dupliques"):
        pts = 5
        facteurs.append({"code": "montants_dupliques", "libelle": "Montants dupliqués",
                         "points": pts,
                         "explication": f"{ind['nb_montants_dupliques']} montant(s) apparaissent plus d'une fois."})
        score += pts

    # Plus grosses écritures répétées
    if montants:
        top = max(abs(m) for m in montants)
        nb_top = sum(1 for m in montants if abs(m) == top)
        if nb_top >= 2 and top >= 1000:
            pts = 10
            facteurs.append({"code": "grosses_ecritures_repetees", "libelle": "Plus grosses écritures répétées",
                             "points": pts,
                             "explication": f"Le plus gros montant ({top}) apparaît {nb_top} fois."})
            score += pts

    # Anomalies nombres ronds significatifs
    ronds = sorted({round(abs(m), 2) for m in montants if abs(m) >= 1000 and round(abs(m)) % 1000 == 0},
                   reverse=True)[:10]
    for montant in ronds:
        anomalies.append({"type": "nombre_rond",
                          "detail": f"Montant rond de {montant}",
                          "explication": "Un montant parfaitement rond et significatif peut correspondre à une estimation ou une écriture forcée, à justifier.",
                          "montant": montant})
    anomalies = anomalies[:20]
    score = max(0, min(100, int(round(score))))
    return {"score": score, "niveau": _niveau(score), "facteurs": facteurs,
            "anomalies": anomalies, "n": n}
