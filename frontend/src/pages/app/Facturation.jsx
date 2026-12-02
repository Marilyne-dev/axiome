import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getAbonnement } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";

const montant = (v, d) => `${new Intl.NumberFormat("fr-FR").format(v || 0)} ${d || ""}`;
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");
const STATUTS = { paye: ["Payé", "b-ok"], en_attente: ["En attente", "b-warn"], echoue: ["Échoué", "b-ko"] };

/* Facturation — offre en cours et historique des paiements du cabinet (les factures de l'abonnement AXIOME). */
export default function Facturation() {
  const { data, error, status, loading, reload } = useAsync(getAbonnement);
  const abo = data?.abonnement;
  const paiements = data?.paiements || [];
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Abonnement AXIOME</p><h1>Facturation</h1>
        <p className="muted">Votre offre et l'historique de vos paiements. Pour payer ou changer d'offre, passez par la page Abonnement.</p></div>
        <div className="head-actions"><Link className="btn btn-primary" to="/espace/abonnement">Gérer l'abonnement</Link></div></div>
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <div className="app-card" style={{ marginBottom: 16 }}>
            <div className="card-h"><h3>Offre en cours</h3>{abo?.statut && <span className="chip">{abo.statut}</span>}</div>
            {abo ? (
              <dl className="facts" style={{ padding: "0 16px 16px" }}>
                <dt>Offre</dt><dd>{abo.plan || abo.plan_code || "—"}</dd>
                <dt>Période</dt><dd>{abo.periode || "—"}</dd>
                <dt>Fin de période</dt><dd>{date(abo.date_fin)}</dd>
              </dl>
            ) : <p className="muted pad">Aucun abonnement actif pour ce cabinet.</p>}
          </div>
          <div className="app-card">
            <div className="card-h"><h3>Historique des paiements</h3><span className="chip">{paiements.length} paiement(s)</span></div>
            {paiements.length ? (
              <div className="table-scroll"><table className="app-table">
                <thead><tr><th>Référence</th><th>Période</th><th className="r">Montant</th><th>Statut</th><th>Date</th></tr></thead>
                <tbody>{paiements.map((p) => {
                  const [lib, cl] = STATUTS[p.statut] || [p.statut, "b-none"];
                  return (
                    <tr key={p.reference}>
                      <td className="mono">{p.reference}</td>
                      <td>{p.periode || "—"}</td>
                      <td className="r"><b>{montant(p.montant, p.devise)}</b></td>
                      <td><span className={`badge ${cl}`}>{lib}</span></td>
                      <td>{date(p.date)}</td>
                    </tr>);
                })}</tbody></table></div>
            ) : <div className="empty-tab"><p>Aucun paiement enregistré pour le moment.</p></div>}
          </div>
        </>
      )}
    </>
  );
}
