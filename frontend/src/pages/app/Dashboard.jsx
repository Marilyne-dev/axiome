import { Link } from "react-router-dom";
import CountUp from "../../components/CountUp.jsx";
import useAsync from "../../components/app/useAsync.js";
import { getDashboard } from "../../api.js";
import { ErrorBox, Icon, ICONS, Loading, MissionsTable, NoCabinet, Verrou } from "../../components/app/ui.jsx";
import { MultiDonut } from "../../components/app/DashViz.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import "./dashboard-phase2.css";

/* Phase 2 — tableau de bord alimenté uniquement par les données réelles de
   GET /espace/dashboard (kpis.risques_eleves, echeances, echeances_30j,
   activite, missions[].categorie/type_libelle). Aucune valeur simulée. */

const KpiCard = ({ icon, label, value, sub, tone, i }) => (
  <div className={`kpi kx k-${tone} ax-kpi`} style={{ "--i": i }}>
    <div className="kx-glow" />
    <div className="kpi-ico"><Icon d={ICONS[icon]} /></div>
    <div>
      <div className="kpi-v"><CountUp to={value} duration={900} /></div>
      <div className="kpi-l">{label}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  </div>
);

/* Date courte fr (jour/mois) pour l'étiquette d'échéance. */
const fmtJourMois = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(d);
};
const fmtDateLongue = (iso) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${iso}T00:00:00`));

/* Date relative fr calculée depuis la vraie date du journal d'audit,
   avec repli sur une date formatée au-delà de 30 jours. */
function tempsRelatif(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const min = Math.floor((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.floor(h / 24);
  if (j <= 30) return `il y a ${j} j`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(d);
}

/* Traduction simple des actions du journal d'audit ; inconnue = telle quelle. */
const ACTIONS = {
  login: "Connexion",
  logout: "Déconnexion",
  create: "Création",
  creation: "Création",
  update: "Modification",
  modification: "Modification",
  delete: "Suppression",
  suppression: "Suppression",
  upload: "Document ajouté",
  import: "Import",
  export: "Export",
  validation: "Validation",
  signature: "Signature",
};
const libelleAction = (a) => ACTIONS[(a || "").toLowerCase()] || a || "Activité";
const DOTS = ["blue", "green", "amber", "violet"];

function AvancementDonut({ pct, missions }) {
  const total = missions.length;
  const groupes = [
    ["planifiees", "Planifiées", missions.filter((m) => m.statut === "planifiee" || m.statut === "brouillon").length, "#2F5BFF"],
    ["en_cours", "En cours", missions.filter((m) => m.statut === "en_cours").length, "#0EA5E9"],
    ["revue", "Révisées", missions.filter((m) => m.statut === "revue" || m.statut === "revisee").length, "#F59E0B"],
    ["cloturees", "Clôturées", missions.filter((m) => m.statut === "cloturee" || m.statut === "terminee").length, "#10B981"],
  ];
  /* Donut multi-segments par statut (parts réelles) ; le % central reste
     l'avancement moyen réel renvoyé par le backend (kpis.avancement_moyen). */
  return (
    <div className="ax-donut-row">
      <MultiDonut
        ariaLabel="Avancement des missions par statut"
        segments={groupes.map(([key, label, value, color]) => ({ key, label, value, color }))}
        centerMain={`${pct}%`}
        centerSub={total ? "avancement" : undefined}
      />
      {total === 0 ? (
        <p className="muted ax-donut-empty">Aucune mission</p>
      ) : (
        <ul className="ax-leg">
          {groupes.map(([key, lbl, val, col]) => (
            <li key={key}>
              <i style={{ background: col }} />
              <span>{lbl}</span>
              <b>{val}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TypeDonut({ missions }) {
  const total = missions.length;
  /* Regroupement par catégorie réelle (repli : libellé du type, puis code du type). */
  const counts = {};
  missions.forEach((m) => {
    const t = m.categorie || m.type_libelle || m.type_mission || "Autre";
    counts[t] = (counts[t] || 0) + 1;
  });
  const colors = ["#2F5BFF", "#0EA5E9", "#F59E0B", "#10B981", "#7C5CFC", "#64748B"];
  let entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length > 5) {
    const reste = entries.slice(5).reduce((a, [, v]) => a + v, 0);
    entries = [...entries.slice(0, 5), ["Autres", reste]];
  }
  const rows = entries.map(([label, value], idx) => ({
    key: label, label, value, color: colors[idx % colors.length],
    pct: total ? Math.round((value / total) * 100) : 0,
  }));

  return (
    <div className="ax-donut-row">
      <MultiDonut
        ariaLabel="Répartition des missions par catégorie"
        segments={rows}
        centerMain={total}
        centerSub={total ? "dossiers" : undefined}
      />
      {total === 0 ? (
        <p className="muted ax-donut-empty">Aucune mission</p>
      ) : (
        <ul className="ax-leg">
          {rows.map((r) => (
            <li key={r.key}>
              <i style={{ background: r.color }} />
              <span>{r.label}</span>
              <b>{r.pct}%</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(getDashboard);
  const ok = data?.cabinet && !data.verrouille;
  const missions = data?.missions || [];
  const echeances = data?.echeances || [];
  const activite = data?.activite || [];
  const cloturees = missions.filter((m) => m.statut === "cloturee" || m.statut === "terminee").length;
  const enCours = Math.max(0, (data?.kpis?.missions || 0) - cloturees);
  const pctCloturees = data?.kpis?.missions ? Math.round((cloturees / data.kpis.missions) * 100) : 0;

  return (
    <div className="ax-dash">
      <div className="ax-dash-head">
        <div>
          <h1>Tableau de bord</h1>
          <p className="muted">
            {data?.cabinet ? `${data.cabinet.nom} · ${data.cabinet.pays}` : user.email}
          </p>
        </div>
        {ok && (
          <div className="ax-dash-actions">
            <Link to="/espace/missions" className="btn btn-primary">Nouvelle mission</Link>
            <Link to="/espace/clients" className="btn btn-ghost">Clients</Link>
          </div>
        )}
      </div>

      {loading && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && !data.cabinet && <NoCabinet />}
      {data?.verrouille && <Verrou statut={data.abonnement?.statut} />}

      {ok && (
        <>
          <div className="kpis ax-kpis">
            <KpiCard i={0} icon="folder" label="Missions en cours" value={enCours} sub={`${data.kpis.missions} mission${data.kpis.missions > 1 ? "s" : ""} au total`} tone="blue" />
            <KpiCard i={1} icon="check" label="Missions clôturées" value={cloturees} sub={data.kpis.missions ? `${pctCloturees}% des missions` : "Aucune mission"} tone="green" />
            <KpiCard i={2} icon="clock" label="Échéances à venir" value={data.echeances_30j ?? 0} sub="≤ 30 jours" tone="violet" />
            <KpiCard i={3} icon="alert" label="Risques élevés" value={data.kpis.risques_eleves ?? 0} sub="Niveau élevé ou critique" tone="red" />
          </div>

          <div className="ax-grid-3">
            <div className="app-card">
              <div className="card-h"><h3>Avancement des missions</h3></div>
              <AvancementDonut pct={data.kpis.avancement_moyen} missions={missions} />
            </div>
            <div className="app-card">
              <div className="card-h"><h3>Répartition par type de mission</h3></div>
              <TypeDonut missions={missions} />
            </div>
            <div className="app-card">
              <div className="card-h">
                <h3>Prochaines échéances</h3>
                <Link to="/espace/missions" className="link-soft">Voir tout →</Link>
              </div>
              {echeances.length ? (
                <ul className="ax-deadlines">
                  {echeances.map((e, idx) => (
                    <li key={`${e.mission_id}-${e.echeance}-${idx}`}>
                      <span className={`ax-date-tag t-${idx % 4}`} title={fmtDateLongue(e.echeance)}>{fmtJourMois(e.echeance)}</span>
                      <span className="ax-deadline-main">
                        <Link to={`/espace/missions/${e.mission_id}`}>{e.libelle}</Link>
                        {e.mission && <small className="ax-deadline-mission">{e.mission}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted pad">Aucune échéance à venir</p>
              )}
            </div>
          </div>

          <div className="ax-grid-2">
            <div className="app-card">
              <div className="card-h"><h3>Activité récente</h3></div>
              {activite.length ? (
                <ul className="ax-activity">
                  {activite.map((a, idx) => (
                    <li key={idx}>
                      <span className={`ax-act-dot ${DOTS[idx % DOTS.length]}`} />
                      <div className="ax-act-main">
                        <b>{libelleAction(a.action)}{a.objet ? ` — ${a.objet}` : ""}</b>
                        <small>
                          {[a.detail, a.utilisateur, tempsRelatif(a.date)].filter(Boolean).join(" · ")}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted pad">Aucune activité récente</p>
              )}
            </div>

            {/* Bloc de navigation vers le module Durabilité : décoratif, sans donnée chiffrée. */}
            <div className="ax-esg-card">
              <div className="ax-esg-overlay" />
              <div className="ax-esg-body">
                <span className="ax-esg-badge">CSRD / ESRS</span>
                <h3>Durabilité &amp; ESG</h3>
                <p>Accédez au module dédié à vos missions de durabilité.</p>
                <Link to="/espace/modules" className="btn btn-primary">En savoir plus →</Link>
              </div>
            </div>
          </div>

          <div className="app-card">
            <div className="card-h">
              <h3>Missions récentes</h3>
              <Link to="/espace/missions" className="link-soft">Voir toutes →</Link>
            </div>
            {missions.length ? <MissionsTable rows={missions} /> : <p className="muted pad">Aucune mission pour le moment.</p>}
          </div>
        </>
      )}
    </div>
  );
}
