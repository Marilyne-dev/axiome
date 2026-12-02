import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getRevues } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";

const STATUTS = { en_cours: ["En cours", "warn"], finalise: ["Finalisée", "ok"], a_faire: ["À faire", "none"] };
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

/* Revues — conclusions des cycles d'audit, toutes missions confondues : ce qui a été revu, et les anomalies relevées. */
export default function Revues() {
  const { data, error, status, loading, reload } = useAsync(getRevues);
  const rows = data || [];
  const anomalies = rows.filter((r) => r.anomalie).length;
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Revue des travaux</p><h1>Revues</h1>
        <p className="muted">Conclusions rendues sur les cycles d'audit du cabinet, avec les anomalies signalées lors de la revue.</p></div></div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <div className="circ-kpis">
            <div className="ck"><span>Conclusions</span><b>{rows.length}</b></div>
            <div className="ck"><span>Finalisées</span><b>{rows.filter((r) => r.statut === "finalise").length}</b></div>
            <div className="ck"><span>Avec anomalie</span><b>{anomalies}</b></div>
          </div>
          <div className="app-card">
            <div className="card-h"><h3>Conclusions de cycles</h3></div>
            {rows.length ? (
              <div className="table-scroll"><table className="app-table">
                <thead><tr><th>Cycle</th><th>Mission</th><th>Statut</th><th>Anomalie</th><th>Date</th></tr></thead>
                <tbody>{rows.map((r) => {
                  const [lib, tone] = STATUTS[r.statut] || [r.statut, "none"];
                  return (
                    <tr key={r.id}>
                      <td><b>{r.cycle}</b>{r.cycle_code && <span className="muted"> ({r.cycle_code})</span>}</td>
                      <td><Link to={`/espace/missions/${r.mission_id}`}>{r.mission}</Link></td>
                      <td><span className={`badge b-${tone}`}>{lib}</span></td>
                      <td>{r.anomalie ? <span className="badge b-ko">Anomalie</span> : <span className="muted">—</span>}</td>
                      <td>{date(r.date)}</td>
                    </tr>);
                })}</tbody></table></div>
            ) : <div className="empty-tab"><p>Aucune conclusion de cycle pour le moment. Les conclusions se rendent dans les cycles de chaque mission.</p></div>}
          </div>
        </>
      )}
    </>
  );
}
