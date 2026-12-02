import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getPreuves } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";

const STATUTS = { brouillon: ["Brouillon", "none"], en_cours: ["En cours", "warn"], valide: ["Validée", "ok"], finalise: ["Finalisée", "ok"] };

/* Preuves — feuilles de travail de toutes les missions du cabinet (module 10). */
export default function Preuves() {
  const { data, error, status, loading, reload } = useAsync(getPreuves);
  const rows = data || [];
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Éléments probants</p><h1>Preuves</h1>
        <p className="muted">Les feuilles de travail qui documentent les diligences, toutes missions confondues.</p></div></div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <div className="app-card">
          <div className="card-h"><h3>Feuilles de travail</h3><span className="chip">{rows.length} feuille(s)</span></div>
          {rows.length ? (
            <div className="table-scroll"><table className="app-table">
              <thead><tr><th>Référence</th><th>Titre</th><th>Cycle</th><th>Mission</th><th>Statut</th></tr></thead>
              <tbody>{rows.map((p) => {
                const [lib, tone] = STATUTS[p.statut] || [p.statut, "none"];
                return (
                  <tr key={p.id}>
                    <td className="mono"><b>{p.reference || "—"}</b></td>
                    <td>{p.titre || "—"}</td>
                    <td><span className="tag">{p.cycle}</span></td>
                    <td><Link to={`/espace/missions/${p.mission_id}`}>{p.mission}</Link></td>
                    <td><span className={`badge b-${tone}`}>{lib}</span></td>
                  </tr>);
              })}</tbody></table></div>
          ) : <div className="empty-tab"><p>Aucune feuille de travail pour le moment. Elles se créent dans les cycles de chaque mission, via l'onglet « Modules ».</p></div>}
        </div>
      )}
    </>
  );
}
