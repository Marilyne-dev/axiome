import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { getCabinets } from "../../api.js";
import { ErrorBox, Loading } from "../../components/app/ui.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useI18n } from "../../i18n.jsx";

/* Paramètres — compte, cabinet, langue. L'administration avancée (équipe, rôles, journaux) reste dans la console du cabinet. */
export default function Parametres() {
  const { user } = useAuth();
  const { lang, setLang } = useI18n();
  const cab = useAsync(getCabinets);
  const cabinets = cab.data || [];
  const actuel = cabinets.find((c) => c.actuel) || cabinets[0];
  const initiales = (user.nom_complet || user.email).split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Configuration</p><h1>Paramètres</h1>
        <p className="muted">Votre compte, votre cabinet et vos préférences d'affichage.</p></div></div>
      <div className="grid-2 gx">
        <div className="app-card">
          <div className="card-h"><h3>Mon compte</h3></div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "0 16px 8px" }}>
            <div className="avatar">{initiales}</div>
            <div><b>{user.nom_complet || user.email}</b><br /><span className="muted">{user.email}</span></div>
          </div>
          <dl className="facts" style={{ padding: "0 16px 16px" }}>
            <dt>Rôles</dt><dd>{user.roles.join(", ") || "—"}</dd>
          </dl>
        </div>
        <div className="app-card">
          <div className="card-h"><h3>Cabinet</h3></div>
          {cab.loading && !cab.data && <Loading />}
          {cab.error && <ErrorBox message={cab.error} onRetry={cab.reload} />}
          {cab.data && (actuel
            ? <dl className="facts" style={{ padding: "0 16px 16px" }}><dt>Cabinet actif</dt><dd>{actuel.nom}</dd>
                <dt>Cabinets accessibles</dt><dd>{cabinets.length}</dd></dl>
            : <p className="muted pad">Aucun cabinet rattaché à ce compte.</p>)}
        </div>
        <div className="app-card">
          <div className="card-h"><h3>Langue d'affichage</h3></div>
          <p className="muted" style={{ padding: "0 16px" }}>Langue de l'interface de l'espace cabinet.</p>
          <p style={{ padding: "0 16px 16px", display: "flex", gap: 8 }}>
            <button type="button" className={`btn-mini${lang === "fr" ? " ok" : ""}`} onClick={() => setLang("fr")}>Français</button>
            <button type="button" className={`btn-mini${lang === "en" ? " ok" : ""}`} onClick={() => setLang("en")}>English</button>
          </p>
        </div>
        <div className="app-card">
          <div className="card-h"><h3>Administration du cabinet</h3></div>
          <p className="muted" style={{ padding: "0 16px" }}>Équipe et invitations, rôles et permissions, journal d'activité, bureaux : ces réglages avancés se font dans la console d'administration du cabinet.</p>
          <p style={{ padding: "0 16px 16px", display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn btn-primary" href="/vue/administration">Ouvrir l'administration</a>
            <Link className="btn btn-ghost" to="/espace/abonnement">Voir l'abonnement</Link>
          </p>
        </div>
      </div>
    </>
  );
}
