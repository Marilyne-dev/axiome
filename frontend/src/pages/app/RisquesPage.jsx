import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getRisquesEspace } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";

const NIVEAUX = { faible: "b-ok", modere: "b-warn", eleve: "b-warn", critique: "b-ko" };

/* Risques — cartographie consolidée de toutes les missions du cabinet (module 7). */
export default function RisquesPage() {
  const { data, error, status, loading, reload } = useAsync(getRisquesEspace);
  const rows = data || [];
  const eleves = rows.filter((r) => r.score >= 15).length;
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Cartographie</p><h1>Risques</h1>
        <p className="muted">Tous les risques identifiés dans les missions du cabinet, triés par score décroissant (probabilité × impact).</p></div></div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <div className="circ-kpis">
            <div className="ck"><span>Risques au total</span><b>{rows.length}</b></div>
            <div className="ck"><span>Scores ≥ 15 (élevés)</span><b>{eleves}</b></div>
            <div className="ck"><span>Score maximum</span><b>{rows.length ? Math.max(...rows.map((r) => r.score)) : 0}</b></div>
          </div>
          <div className="app-card">
            <div className="card-h"><h3>Cartographie du cabinet</h3></div>
            {rows.length ? (
              <div className="table-scroll"><table className="app-table">
                <thead><tr><th>Risque</th><th>Catégorie</th><th>Mission</th><th>Client</th><th className="r">Prob. × Impact</th><th className="r">Score</th><th>Niveau</th></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.libelle}</b></td>
                    <td><span className="tag">{r.categorie || "—"}</span></td>
                    <td><Link to={`/espace/missions/${r.mission_id}?tab=risques`}>{r.mission}</Link></td>
                    <td>{r.client}</td>
                    <td className="r">{r.probabilite} × {r.impact}</td>
                    <td className="r"><b>{r.score}</b></td>
                    <td><span className={`badge ${NIVEAUX[r.niveau] || "b-none"}`}>{r.niveau}</span></td>
                  </tr>))}
                </tbody></table></div>
            ) : <div className="empty-tab"><p>Aucun risque cartographié pour le moment. Les risques se saisissent dans l'onglet « Risques » de chaque mission.</p></div>}
          </div>
        </>
      )}
    </>
  );
}
