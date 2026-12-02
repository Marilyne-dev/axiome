import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getRapportsEspace } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";

/* Rapports — accès aux livrables de chaque mission (module 17) : lettre de mission, synthèse, rapport général… */
export default function RapportsPage() {
  const { data, error, status, loading, reload } = useAsync(getRapportsEspace);
  const rows = data || [];
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Livrables</p><h1>Rapports</h1>
        <p className="muted">Choisissez une mission pour générer ses rapports : lettre de mission, note de synthèse, feuille de garde et rapport général, en Word ou PDF.</p></div></div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <div className="app-card">
          <div className="card-h"><h3>Missions du cabinet</h3><span className="chip">{rows.length} mission(s)</span></div>
          {rows.length ? (
            <div className="table-scroll"><table className="app-table">
              <thead><tr><th>Mission</th><th>Client</th><th>Exercice</th><th>Statut</th><th className="r">Rapports</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.mission_id}>
                  <td><b>{r.mission}</b></td>
                  <td>{r.client}</td>
                  <td>{r.exercice || "—"}</td>
                  <td><span className="chip">{r.statut}</span></td>
                  <td className="r"><Link className="btn-mini" to={`/espace/missions/${r.mission_id}?tab=rapports`}>Ouvrir les rapports →</Link></td>
                </tr>))}
              </tbody></table></div>
          ) : <div className="empty-tab"><p>Aucune mission pour le moment. Créez une mission pour générer ses rapports.</p></div>}
        </div>
      )}
    </>
  );
}
