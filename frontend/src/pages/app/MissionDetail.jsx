import { Fragment, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { basculerDiligence, calculerSeuils, getAnalyse, getBenford, getControles, getIndicateursFraude, getMission, getRevue, getScoreFraude, importerBalance } from "../../api.js";
import { ErrorBox, Loading, Progress, Verrou } from "../../components/app/ui.jsx";
import Risques, { Heat } from "./missionTabs/Risques.jsx";
import "./mission-phase2.css";
import Planification from "./missionTabs/Planification.jsx";
import Acceptation from "./missionTabs/Acceptation.jsx";
import Rapports from "./missionTabs/Rapports.jsx";
import Modules from "./missionTabs/Modules.jsx";
import Circularisation from "./missionTabs/Circularisation.jsx";
import Recommandations from "./missionTabs/Recommandations.jsx";
import Messages from "./missionTabs/Messages.jsx";

const nb = (v, d = 0) => (v == null ? "—" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: d }).format(v));
const PHASES = [["acceptation", "Acceptation"], ["planification", "Planification"], ["realisation", "Réalisation"], ["finalisation", "Finalisation"]];
const AGREGATS = [["capitaux_propres", "Capitaux propres"], ["dettes_financieres", "Dettes financières"], ["immobilisations", "Immobilisations"], ["stocks", "Stocks"], ["creances_clients", "Créances clients"], ["dettes_fournisseurs", "Dettes fournisseurs"], ["tresorerie_actif", "Trésorerie active"],
  ["fonds_de_roulement_net_global", "Fonds de roulement net global"], ["besoin_en_fonds_de_roulement", "Besoin en fonds de roulement"], ["tresorerie_nette", "Trésorerie nette"]];
const RATIOS = [["liquidite_generale", "Liquidité générale"], ["autonomie_financiere", "Autonomie financière"], ["taux_endettement", "Taux d'endettement"], ["couverture_immobilisations", "Couverture des immobilisations"], ["poids_bfr", "Poids du BFR"]];

const Sans = ({ children }) => <div className="empty-tab"><p>{children}</p></div>;

/* Phase 2 — palette stable des barres de cycles (couleur par index). */
const CYCLE_COLORS = ["#2F5BFF", "#0EA5E9", "#F59E0B", "#7C5CFC", "#10B981", "#06B6D4"];

const RISQUE_LABELS = { faible: "Faible", modere: "Modéré", eleve: "Élevé", critique: "Critique", aucun: "Aucun risque" };

const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
};

const fmtTaille = (octets) => {
  if (octets == null) return "—";
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${nb(octets / 1024, 1)} Ko`;
  return `${nb(octets / (1024 * 1024), 1)} Mo`;
};

/* Icône document : pastille portant l'extension (ou le type GED à défaut). */
const docBadge = (doc) => {
  const ext = (doc.nom || "").includes(".") ? doc.nom.split(".").pop().toLowerCase() : "";
  const label = (ext || doc.type_doc || "doc").slice(0, 4).toUpperCase();
  const kind = ext === "pdf" || doc.type_doc === "pdf" ? "k-pdf"
    : ["xls", "xlsx", "csv"].includes(ext) ? "k-xls"
    : ["doc", "docx", "odt"].includes(ext) ? "k-doc"
    : ["png", "jpg", "jpeg", "gif", "webp"].includes(ext) ? "k-img" : "";
  return { label, kind };
};

const initiales = (nom) => (nom || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/* Jauge demi-cercle : zones verte (0-8) / orange (9-15) / rouge (16-25),
   arc proportionnel et aiguille positionnés sur score_max / 25. */
function RisqueGauge({ risque }) {
  const score = Math.max(0, Math.min(25, risque?.score_max || 0));
  const ratio = score / 25;
  const R = 78;
  const C = 100;
  const CY = 102;
  const LEN = Math.PI * R;
  const zones = [
    { from: 0, to: 9 / 25, col: "#10B981" },
    { from: 9 / 25, to: 16 / 25, col: "#F59E0B" },
    { from: 16 / 25, to: 1, col: "#EF4444" },
  ];
  const arc = "M 22 102 A 78 78 0 0 1 178 102";
  const ang = Math.PI * (1 - ratio);
  const nx = C + 56 * Math.cos(ang);
  const ny = CY - 56 * Math.sin(ang);
  const niveau = risque?.niveau || "aucun";
  return (
    <div className="p2-gauge">
      <svg viewBox="0 0 200 112" role="img" aria-label={`Risque global : ${RISQUE_LABELS[niveau] || niveau}, score maximal ${score} sur 25`}>
        {zones.map((z) => (
          <path key={z.col} d={arc} fill="none" stroke={z.col} strokeWidth="15" strokeLinecap="butt" opacity=".28"
            strokeDasharray={`${Math.max(0, (z.to - z.from) * LEN - 3)} ${LEN}`} strokeDashoffset={-z.from * LEN} />
        ))}
        {ratio > 0 && (
          <path d={arc} fill="none" stroke="#2F5BFF" strokeWidth="15" strokeLinecap="round" opacity=".9"
            strokeDasharray={`${ratio * LEN} ${LEN}`} strokeDashoffset="0" />
        )}
        <line x1={C} y1={CY} x2={nx} y2={ny} stroke="#0B1533" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx={C} cy={CY} r="6.5" fill="#0B1533" />
      </svg>
      <div className={`p2-gauge-level t-${niveau}`}>{RISQUE_LABELS[niveau] || niveau}</div>
      <div className="p2-gauge-score">Score maximal : {score} / 25</div>
    </div>
  );
}

function Apercu({ m, reload, onTab }) {
  const faits = m.diligences.filter((d) => d.fait).length;
  const [busy, setBusy] = useState(0);
  const toggle = async (d) => { setBusy(d.id); try { await basculerDiligence(m.id, d.id); await reload(); } finally { setBusy(0); } };
  const cycles = m.cycles || [];
  const documents = m.documents || [];
  const risque = m.risque_global || { niveau: "aucun", score_max: 0, nb: m.nb_risques || 0 };
  const nbRisques = risque.nb ?? m.nb_risques ?? 0;
  const heatTotal = (m.heatmap?.matrice || []).reduce((s, row) => s + (row || []).reduce((a, v) => a + (v || 0), 0), 0);
  const nbAnomalies = m.nb_anomalies || 0;
  /* Lien ARIANA : l'onglet « Fraude » est l'écran de détection d'anomalies de la
     mission (Benford, indicateurs) — c'est lui qui porte les anomalies, pas
     l'assistant général. Sans balance ni anomalie, on renvoie vers l'import. */
  const arianaTab = nbAnomalies > 0 || m.balance.nb_lignes ? "fraude" : "balance";
  return (
    <div className="p2-synthese">
      <div className="p2-main">
        <div className="app-card">
          <div className="card-h"><h3>Cycles d'audit</h3><span className="chip">{m.referentiel}</span></div>
          {cycles.length ? (
            <div className="ax-cycles-bars">
              {cycles.map((c, i) => (
                <div key={c.id} className="ax-cycle-row">
                  <span className="ax-cycle-name" title={c.libelle}>{c.libelle}</span>
                  <div className="ax-bar-track"><div className="ax-bar-fill" style={{ width: `${c.avancement || 0}%`, background: CYCLE_COLORS[i % CYCLE_COLORS.length] }} /></div>
                  <b className="ax-cycle-pct">{c.avancement || 0}%</b>
                </div>
              ))}
            </div>
          ) : <p className="muted" style={{ marginTop: 8 }}>Aucun cycle pour cette mission.</p>}
        </div>

        <div className="app-card">
          <div className="card-h"><h3>Risque global</h3></div>
          <RisqueGauge risque={risque} />
          <p className="muted" style={{ fontSize: 13, margin: "8px 0 4px", textAlign: "center" }}>{nbRisques} risque(s) identifié(s) sur le dossier.</p>
          <div style={{ textAlign: "center" }}>
            <button type="button" className="link-soft p2-gauge-link" style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }} onClick={() => onTab("risques")}>
              Voir la cartographie →
            </button>
          </div>
        </div>

        <div className="app-card">
          <div className="card-h"><h3>Prochaines étapes</h3><span className="chip">{faits} / {m.diligences.length}</span></div>
          <div className="prog-line"><Progress value={faits} max={m.diligences.length} /></div>
          <ul className="checklist">{m.diligences.map((d) => (
            <li key={d.id}><label><input type="checkbox" checked={d.fait} disabled={busy === d.id} onChange={() => toggle(d)} /><span className={d.fait ? "done" : ""}>{d.libelle}</span></label></li>))}</ul>
        </div>

        <div className="app-card">
          <div className="card-h"><h3>Documents récents</h3>{documents.length > 0 && <span className="chip">{documents.length}</span>}</div>
          {documents.length ? (
            <>
              <ul className="p2-docs">
                {documents.slice(0, 5).map((d) => { const b = docBadge(d); return (
                  <li key={d.id} className="p2-doc-row">
                    <span className={`p2-doc-ico ${b.kind}`}>{b.label}</span>
                    <span className="p2-doc-main">
                      <span className="p2-doc-name" title={d.nom}>{d.nom}</span>
                      <span className="p2-doc-meta">{fmtDate(d.date)}{d.cycle_code ? ` · Cycle ${d.cycle_code}` : ""}</span>
                    </span>
                  </li>); })}
              </ul>
              <button type="button" className="link-soft p2-card-link" onClick={() => onTab("modules")}>Voir tout →</button>
            </>
          ) : <p className="muted" style={{ marginTop: 8 }}>Aucun document pour cette mission.</p>}
        </div>

        <div className="app-card">
          <h3>Dossier</h3>
          <dl className="facts">
            <dt>Client</dt><dd>{m.client.raison_sociale}</dd><dt>Exercice</dt><dd>{m.exercice || "—"}</dd>
            <dt>Référentiel</dt><dd><span className="mono tag">{m.referentiel}</span></dd><dt>Pays · devise</dt><dd>{m.pays} · {m.devise}</dd>
            <dt>Base normative</dt><dd>{m.base_normative || "—"}</dd><dt>Livrable</dt><dd>{m.livrable || "—"}</dd>
            <dt>Balance importée</dt><dd>{m.balance.nb_lignes ? `${nb(m.balance.nb_lignes)} lignes` : "Pas encore"}</dd>
            <dt>Seuil de signification</dt><dd>{m.seuils ? `${nb(m.seuils.signification)} ${m.devise}` : "Non calculé"}</dd>
          </dl>
        </div>

        <div className="app-card ax-ariana-card">
          <div className="card-h"><h3>Assistant IA — ARIANA</h3><span className="chip">IA intégrée</span></div>
          <p style={{ fontSize: 14, margin: "8px 0 14px" }}>
            {nbAnomalies > 0
              ? `${nbAnomalies} anomalie(s) détectée(s) sur les conclusions de cycles.`
              : m.balance.nb_lignes
                ? `Aucune anomalie signalée sur les conclusions de cycles. Analyse prête sur ${nb(m.balance.nb_lignes)} lignes de balance : détection d'anomalies et rédaction assistée disponibles.`
                : "Aucune anomalie signalée sur les conclusions de cycles. Importez une balance pour activer la détection d'anomalies et l'assistance rédactionnelle ARIANA."}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onTab(arianaTab)}>Voir les détails →</button>
        </div>
      </div>

      <aside className="p2-side">
        <div className="app-card">
          <div className="card-h"><h3>Pièces jointes</h3>{documents.length > 0 && <span className="chip">{documents.length}</span>}</div>
          {documents.length ? (
            <ul className="p2-docs p2-docs-scroll">
              {documents.map((d) => { const b = docBadge(d); return (
                <li key={d.id} className="p2-doc-row">
                  <span className={`p2-doc-ico ${b.kind}`}>{b.label}</span>
                  <span className="p2-doc-main">
                    <span className="p2-doc-name" title={d.nom}>{d.nom}</span>
                    <span className="p2-doc-meta">{d.type_doc || "Document"}{d.cycle_code ? ` · Cycle ${d.cycle_code}` : ""} · {fmtDate(d.date)}</span>
                  </span>
                  <span className="p2-doc-size">{fmtTaille(d.taille)}</span>
                </li>); })}
            </ul>
          ) : <p className="muted" style={{ marginTop: 8 }}>Aucune pièce jointe pour cette mission.</p>}
          <button type="button" className="btn btn-primary p2-card-link" onClick={() => onTab("modules")}>Importer un fichier</button>
        </div>

        <div className="app-card p2-matrix">
          <div className="card-h"><h3>Matrice des risques</h3><span className="chip">{heatTotal} risque(s)</span></div>
          <Heat matrice={m.heatmap?.matrice} />
          {!heatTotal && <p className="muted p2-matrix-note">Aucun risque cartographié.</p>}
          <button type="button" className="link-soft p2-card-link" onClick={() => onTab("risques")}>Voir la cartographie →</button>
        </div>
      </aside>
    </div>
  );
}

function Balance({ m, reload }) {
  const [file, setFile] = useState(null); const [res, setRes] = useState(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const ctl = useAsync(() => (m.balance.nb_lignes ? getControles(m.id) : Promise.resolve(null)), [m.balance.nb_lignes]);
  const go = async (e) => { e.preventDefault(); if (!file) return; setBusy(true); setErr(""); setRes(null);
    try { setRes(await importerBalance(m.id, file)); await reload(); ctl.reload(); } catch (e2) { setErr(e2.message); } setBusy(false); };
  return (
    <>
      <form className="app-card" onSubmit={go}>
        <h3>Importer la balance générale</h3>
        <p className="muted">Fichier Excel (.xlsx). Les colonnes (compte, libellé, solde N, solde N-1, mouvements) sont reconnues automatiquement. Réimporter remplace la balance précédente.</p>
        <div className="file-row"><input type="file" accept=".xlsx,.xlsm" onChange={(e) => setFile(e.target.files[0] || null)} />
          <button className="btn btn-primary" disabled={!file || busy}>{busy ? "Import…" : "Importer"}</button></div>
        {err && <div className="alert ko" style={{ marginTop: 12 }}>{err}</div>}
        {res && <div className="alert ok" style={{ marginTop: 12 }}>{nb(res.lignes_importees)} lignes importées.</div>}
      </form>
      {ctl.data && (
        <div className="app-card"><h3>Contrôles de cohérence</h3>
          {ctl.data.controles.map((c, i) => <div key={i} className="ctl"><span className={`badge b-${c.statut === "ok" ? "ok" : "ko"}`}>{c.statut === "ok" ? "OK" : "Anomalie"}</span><div><b>{c.libelle}</b><small>{c.detail}</small></div></div>)}
        </div>)}
    </>
  );
}

function Seuils({ m, reload }) {
  const [f, setF] = useState({ resultat_net: "", chiffre_affaires: "", capitaux_propres: "" });
  const [res, setRes] = useState(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = async (e) => { e.preventDefault(); setBusy(true); setErr("");
    try { setRes(await calculerSeuils(m.id, { resultat_net: Number(f.resultat_net) || 0, chiffre_affaires: Number(f.chiffre_affaires) || 0, capitaux_propres: Number(f.capitaux_propres) || 0 })); await reload(); }
    catch (e2) { setErr(e2.message); } setBusy(false); };
  const s = res ? { signification: res.seuil_signification, planification: res.seuil_planification, remontee: res.seuil_remontee, base: res.base_retenue } : m.seuils;
  return (
    <div className="grid-2">
      <form className="app-card" onSubmit={go}>
        <h3>Calcul des seuils (NEP 320)</h3>
        <p className="muted">Saisissez les agrégats de référence en {m.devise}. Les taux par défaut sont paramétrables côté serveur.</p>
        <div className="form-grid one">
          <label className="field">Résultat net<input type="number" step="any" value={f.resultat_net} onChange={set("resultat_net")} /></label>
          <label className="field">Chiffre d'affaires<input type="number" step="any" value={f.chiffre_affaires} onChange={set("chiffre_affaires")} /></label>
          <label className="field">Capitaux propres<input type="number" step="any" value={f.capitaux_propres} onChange={set("capitaux_propres")} /></label>
        </div>
        {err && <div className="alert ko" style={{ margin: "12px 0" }}>{err}</div>}
        <button className="btn btn-primary" disabled={busy} style={{ marginTop: 14 }}>{busy ? "Calcul…" : "Calculer et enregistrer"}</button>
      </form>
      <div className="app-card"><h3>Résultat</h3>
        {s ? (<div className="seuils">
          <div className="kpi2"><span>Seuil de signification</span><b>{nb(s.signification)} {m.devise}</b></div>
          <div className="kpi2"><span>Seuil de planification</span><b>{nb(s.planification)} {m.devise}</b></div>
          <div className="kpi2"><span>Seuil de remontée</span><b>{nb(s.remontee)} {m.devise}</b></div>
          <small className="muted">Base retenue : {s.base || "—"}</small></div>) : <p className="muted">Aucun seuil calculé pour cette mission.</p>}
      </div>
    </div>
  );
}

function Analyse({ m }) {
  const a = useAsync(() => getAnalyse(m.id)); const r = useAsync(() => getRevue(m.id));
  if (!m.balance.nb_lignes) return <Sans>Importez d'abord la balance (onglet « Balance ») pour voir l'analyse financière.</Sans>;
  const sig = r.data?.lignes.filter((l) => l.significatif) || [];
  return (
    <>
      {a.error && <ErrorBox message={a.error} onRetry={a.reload} />}
      {a.data && (<div className="grid-2">
        <div className="app-card"><h3>Structure financière</h3><dl className="facts">{AGREGATS.map(([k, l]) => <Fragment key={k}><dt>{l}</dt><dd>{nb(a.data.agregats[k])} {m.devise}</dd></Fragment>)}</dl></div>
        <div className="app-card"><h3>Ratios</h3><dl className="facts">{RATIOS.map(([k, l]) => <Fragment key={k}><dt>{l}</dt><dd>{nb(a.data.ratios[k], 2)}</dd></Fragment>)}</dl>
          <small className="muted">Indicateurs d'aide à l'analyse, à recouper avec la liasse.</small></div></div>)}
      <div className="app-card"><h3>Revue analytique N / N-1</h3>
        {r.data && (<>
          <p className="muted">{m.seuils ? `Seuil de remontée appliqué : ${nb(r.data.seuil_applique)} ${m.devise} — ` : "Calculez les seuils pour signaler les écarts significatifs. "}{r.data.nb_significatifs} écart(s) significatif(s) sur {r.data.nb_comptes} comptes.</p>
          <div className="table-scroll"><table className="app-table"><thead><tr><th>Compte</th><th>Libellé</th><th className="r">N</th><th className="r">N-1</th><th className="r">Variation</th><th className="r">%</th></tr></thead>
            <tbody>{(sig.length ? sig : r.data.lignes.slice(0, 15)).map((l) => <tr key={l.compte} className={l.significatif ? "hot" : ""}><td className="mono">{l.compte}</td><td>{l.libelle}</td>
              <td className="r">{nb(l.solde_n)}</td><td className="r">{nb(l.solde_n1)}</td><td className="r">{nb(l.variation)}</td><td className="r">{l.variation_pct == null ? "—" : `${nb(l.variation_pct * 100, 1)} %`}</td></tr>)}</tbody></table></div>
          {!sig.length && <small className="muted">Aucun écart significatif : affichage des 15 premiers comptes.</small>}</>)}
      </div>
    </>
  );
}

function Fraude({ m }) {
  const b = useAsync(() => getBenford(m.id)); const ind = useAsync(() => getIndicateursFraude(m.id));
  const sc = useAsync(() => getScoreFraude(m.id));
  if (!m.balance.nb_lignes) return <Sans>Importez d'abord la balance pour lancer les tests de détection.</Sans>;
  return (
    <>
      {sc.data && sc.data.score != null && (
        <div className="app-card"><h3>Score de risque de fraude — {sc.data.score} / 100 ({sc.data.niveau})</h3>
          <p className="muted">Score calculé localement par des règles explicables — chaque point est justifié ci-dessous. Ce n'est pas un jugement d'audit.</p>
          <div className="prog-line"><Progress value={sc.data.score} max={100} tone={sc.data.score >= 75 ? "red" : sc.data.score >= 25 ? "warn" : "green"} /><span>{sc.data.score} / 100</span></div>
          {sc.data.facteurs?.length > 0 && (<div className="table-scroll"><table className="app-table">
            <thead><tr><th>Facteur</th><th className="r">Points</th><th>Explication</th></tr></thead>
            <tbody>{sc.data.facteurs.map((f) => <tr key={f.code}><td><b>{f.libelle}</b></td><td className="r">+{f.points}</td><td>{f.explication}</td></tr>)}</tbody></table></div>)}
          {sc.data.anomalies?.length > 0 && (<>
            <h4 style={{ margin: "14px 0 6px" }}>Anomalies expliquées ({sc.data.anomalies.length})</h4>
            <ul style={{ margin: 0, paddingLeft: 18 }}>{sc.data.anomalies.map((a, i) => <li key={i} style={{ marginBottom: 4 }}><b>{a.type}</b> — {a.detail} <span className="muted">({a.explication}{a.montant != null ? ` · ${nb(a.montant)} ${m.devise}` : ""})</span></li>)}</ul>
          </>)}
        </div>
      )}
      <div className="app-card"><h3>Loi de Benford — premier chiffre des soldes</h3>
        {b.error && <p className="alert ko">{b.error}</p>}
        {b.data && (b.data.exploitable ? (<>
          <div className="benford">{b.data.distribution.map((d) => (
            <div key={d.chiffre} className="bf-col"><div className="bf-bars"><i className="obs" style={{ height: `${d.observe * 190}px` }} title={`Observé ${nb(d.observe * 100, 1)} %`} /><i className="att" style={{ height: `${d.attendu * 190}px` }} title={`Attendu ${nb(d.attendu * 100, 1)} %`} /></div><b>{d.chiffre}</b></div>))}</div>
          <div className="bf-leg"><span><i className="obs" />Observé</span><span><i className="att" />Attendu (Benford)</span></div>
          <p>Conformité : <b>{b.data.conformite}</b> · MAD {b.data.mad} · χ² {b.data.khi2} (seuil 5 % : {b.data.khi2_critique_5pct}) sur {nb(b.data.n)} montants.
            {b.data.suspicion ? " L'écart justifie des investigations complémentaires." : ""}</p>
          {b.data.n < 100 && <p className="alert ko" style={{ background: "#FFF9E6", color: "#8A6300" }}>Échantillon réduit ({nb(b.data.n)} montants) : le test de Benford n'est fiable qu'à partir de plusieurs centaines de valeurs. Interprétez avec prudence.</p>}
        </>) : <p className="muted">{b.data.message}</p>)}
        <small className="muted">Ces signaux sont des pistes d'investigation, jamais un jugement d'audit.</small>
      </div>
      {ind.data?.n > 0 && (<div className="app-card"><h3>Indicateurs complémentaires</h3>
        <dl className="facts"><dt>Montants analysés</dt><dd>{nb(ind.data.n)}</dd><dt>Nombres ronds (≥ 1 000)</dt><dd>{nb(ind.data.nombres_ronds)} ({nb(ind.data.part_nombres_ronds * 100, 1)} %)</dd>
          <dt>Montants dupliqués</dt><dd>{nb(ind.data.nb_montants_dupliques)}</dd></dl></div>)}
    </>
  );
}

const ONGLETS = [["apercu", "Synthèse"], ["acceptation", "Acceptation"], ["planification", "Planification"], ["risques", "Risques"], ["balance", "Balance"], ["seuils", "Seuils"], ["analyse", "Analyse"], ["fraude", "Fraude"], ["confirmations", "Confirmations"], ["recommandations", "Recommandations"], ["messages", "Messages"], ["rapports", "Rapports"], ["modules", "Modules"]];

export default function MissionDetail() {
  const { id } = useParams(); const [sp] = useSearchParams();
  const [tab, setTab] = useState(() => { const t = sp.get("tab"); return ONGLETS.some(([c]) => c === t) ? t : "apercu"; });
  const { data: m, error, status, loading, reload } = useAsync(() => getMission(id), [id]);
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow"><Link to="/espace/missions">Missions</Link> &gt; Mission n°{id}</p>
          <h1>{m ? m.intitule : "Mission"}</h1>
          {m && <p className="muted">{m.client.raison_sociale} · Exercice {m.exercice || "—"} · {m.type_libelle}</p>}
        </div>
        {m && (
          <div className="ax-dash-actions">
            {m.equipe?.length > 0 && (
              <div className="p2-team" aria-label="Équipe de la mission">
                {m.equipe.slice(0, 4).map((e) => (
                  <span key={e.user_id} className="p2-avatar" title={e.role_mission ? `${e.nom} — ${e.role_mission}` : e.nom}>{initiales(e.nom)}</span>
                ))}
                {m.equipe.length > 4 && <span className="p2-avatar p2-more" title={`${m.equipe.length - 4} membre(s) supplémentaire(s)`}>+{m.equipe.length - 4}</span>}
              </div>
            )}
            <span className="chip" style={{ alignSelf: "center" }}>{m.statut}</span>
            <button type="button" className="btn btn-primary" onClick={() => setTab("rapports")}>Actions →</button>
          </div>
        )}
      </div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !m && <Loading />}
      {m && (<>
        <div className="phases">{PHASES.map(([c, l], i) => <span key={c} className={`phase${m.statut === c ? " on" : ""}`}><em>{i + 1}</em>{l}</span>)}</div>
        <div className="tabs">{ONGLETS.map(([c, l]) => <button key={c} className={tab === c ? "on" : ""} onClick={() => setTab(c)}>{l}</button>)}</div>
        {tab === "apercu" && <Apercu m={m} reload={reload} onTab={setTab} />}
        {tab === "acceptation" && <Acceptation m={m} reload={reload} />}
        {tab === "planification" && <Planification m={m} />}
        {tab === "risques" && <Risques m={m} />}
        {tab === "balance" && <Balance m={m} reload={reload} />}
        {tab === "seuils" && <Seuils m={m} reload={reload} />}
        {tab === "analyse" && <Analyse m={m} />}
        {tab === "fraude" && <Fraude m={m} />}
        {tab === "confirmations" && <Circularisation m={m} />}
        {tab === "recommandations" && <Recommandations m={m} />}
        {tab === "messages" && <Messages m={m} />}
        {tab === "rapports" && <Rapports m={m} />}
        {tab === "modules" && <Modules m={m} />}
      </>)}
    </>
  );
}
