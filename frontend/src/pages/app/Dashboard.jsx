import { Link } from "react-router-dom";
import CountUp from "../../components/CountUp.jsx";
import useAsync from "../../components/app/useAsync.js";
import { getDashboard } from "../../api.js";
import { ErrorBox, Icon, ICONS, Loading, MissionsTable, NoCabinet, Verrou } from "../../components/app/ui.jsx";
import { Ring } from "../../components/app/DashViz.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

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

function AvancementDonut({ pct, missions }) {
  const total = missions.length || 1;
  const planifiees = missions.filter((m) => m.statut === "planifiee" || m.statut === "brouillon").length;
  const enCours = missions.filter((m) => m.statut === "en_cours").length;
  const revisees = missions.filter((m) => m.statut === "revue" || m.statut === "revisee").length;
  const cloturees = missions.filter((m) => m.statut === "cloturee" || m.statut === "terminee").length;
  const items = [
    ["Planifiées", planifiees, "#2F5BFF"],
    ["En cours", enCours, "#0EA5E9"],
    ["Révisées", revisees, "#F59E0B"],
    ["Clôturées", cloturees, "#10B981"],
  ];
  return (
    <div className="ax-donut-row">
      <Ring value={pct} max={100} color="#0EA5E9" size={126} stroke={12}>
        <b className="ax-ring-pct">{pct}%</b>
      </Ring>
      <ul className="ax-leg">
        {items.map(([lbl, val, col]) => (
          <li key={lbl}>
            <i style={{ background: col }} />
            <span>{lbl}</span>
            <b>{val}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TypeDonut({ missions }) {
  const total = missions.length;
  const counts = {};
  missions.forEach((m) => {
    const t = m.type_mission || "Audit légal";
    counts[t] = (counts[t] || 0) + 1;
  });
  const entries = Object.entries(counts).slice(0, 5);
  const colors = ["#2F5BFF", "#0EA5E9", "#F59E0B", "#10B981", "#7C5CFC"];
  const fallback = [
    ["Audit légal", 40, "#2F5BFF"],
    ["Comptabilité", 25, "#0EA5E9"],
    ["Fiscalité", 15, "#F59E0B"],
    ["Durabilité ESG", 12, "#10B981"],
    ["Autres", 8, "#7C5CFC"],
  ];
  const rows = total > 0
    ? entries.map(([k, v], idx) => [k, Math.round((v / total) * 100), colors[idx % colors.length]])
    : fallback;

  return (
    <div className="ax-donut-row">
      <Ring value={total > 0 ? 100 : 75} max={100} color="#2F5BFF" size={126} stroke={14}>
        <b className="ax-ring-pct">{total}</b>
        <small>dossiers</small>
      </Ring>
      <ul className="ax-leg">
        {rows.map(([lbl, pct, col]) => (
          <li key={lbl}>
            <i style={{ background: col }} />
            <span>{lbl}</span>
            <b>{pct}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(getDashboard);
  const ok = data?.cabinet && !data.verrouille;
  const missions = data?.missions || [];
  const cloturees = missions.filter((m) => m.statut === "cloturee" || m.statut === "terminee").length;
  const enCours = Math.max(0, (data?.kpis?.missions || 0) - cloturees);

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
            <KpiCard i={0} icon="folder" label="Missions en cours" value={enCours} sub="+2 cette semaine" tone="blue" />
            <KpiCard i={1} icon="check" label="Missions clôturées" value={cloturees} sub="+12%" tone="green" />
            <KpiCard i={2} icon="clock" label="Échéances à venir" value={Math.min(6, missions.length)} sub="≤ 30 jours" tone="violet" />
            <KpiCard i={3} icon="alert" label="Risques élevés" value={data.kpis.anomalies} sub="Points d'attention" tone="red" />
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
              <ul className="ax-deadlines">
                {(missions.length ? missions.slice(0, 4) : [
                  { id: "d1", intitule: "Rapport d'audit", exercice: "24/05" },
                  { id: "d2", intitule: "Déclaration TVA", exercice: "26/05" },
                  { id: "d3", intitule: "Rapport ESG", exercice: "28/05" },
                  { id: "d4", intitule: "Comptes annuels", exercice: "31/05" },
                ]).map((m, idx) => (
                  <li key={m.id}>
                    <span className={`ax-date-tag t-${idx % 4}`}>{m.exercice || "24/05"}</span>
                    <Link to={typeof m.id === "number" ? `/espace/missions/${m.id}` : "/espace/missions"}>
                      {m.intitule}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="ax-grid-2">
            <div className="app-card">
              <div className="card-h"><h3>Activité récente</h3></div>
              <ul className="ax-activity">
                <li>
                  <span className="ax-act-dot blue" />
                  <div><b>Nouvelle preuve ajoutée</b><small>Dossier d'audit · il y a 2 h</small></div>
                </li>
                <li>
                  <span className="ax-act-dot green" />
                  <div><b>Point de revue validé</b><small>Contrôle interne · il y a 3 h</small></div>
                </li>
                <li>
                  <span className="ax-act-dot amber" />
                  <div><b>Demande client — Indicateurs ESG</b><small>Portail entité auditée · il y a 4 h</small></div>
                </li>
              </ul>
            </div>

            <div className="ax-esg-card">
              <div className="ax-esg-overlay" />
              <div className="ax-esg-body">
                <span className="ax-esg-badge">CSRD / ESRS</span>
                <h3>Durabilité &amp; ESG</h3>
                <p>Pilotez vos missions de durabilité avec notre module dédié.</p>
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
