import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import Logo from "../Logo.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { Icon, ICONS } from "./ui.jsx";
import { modulesCabinetPour } from "../../modules.js";
import { pick, useI18n } from "../../i18n.jsx";
import { getCabinets, getNotifications, rechercherEspace } from "../../api.js";
import "./applayout-maquette.css";

const SPARK = <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />;
// Ordre de la maquette : Tableau de bord, Missions, Clients, Documents, Preuves, Risques,
// Revues, Rapports, Facturation, Paramètres — chaque entrée a sa page React dédiée.
const NAV = [
  ["/espace", "nav.dashboard", ICONS.home, true],
  ["/espace/missions", "nav.missions", ICONS.folder],
  ["/espace/clients", "nav.clients", ICONS.users],
  ["/espace/documents", "nav.documents", ICONS.doc],
  ["/espace/preuves", "nav.evidence", ICONS.shield],
  ["/espace/risques", "nav.risks", ICONS.alert],
  ["/espace/revues", "nav.reviews", ICONS.eye],
  ["/espace/rapports", "nav.reports", ICONS.doc],
  ["/espace/facturation", "nav.billing", ICONS.card],
  ["/espace/parametres", "nav.settings", ICONS.settings],
];
const NAV_SECONDAIRE = [
  ["/espace/assistant", "nav.assistant", SPARK],
  ["/espace/abonnement", "nav.subscription", ICONS.card],
];

const menuPop = {
  position: "absolute", top: "calc(100% + 8px)", right: 0, minWidth: 280, maxWidth: 360, zIndex: 60,
  background: "#fff", border: "1px solid var(--line)", borderRadius: 12, boxShadow: "0 14px 34px rgba(11,21,51,.18)",
  padding: 8, maxHeight: 380, overflowY: "auto",
};
const menuItem = {
  display: "block", width: "100%", textAlign: "left", padding: "8px 10px", borderRadius: 8,
  background: "none", border: "none", font: "inherit", fontSize: 13.5, cursor: "pointer", color: "inherit",
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState(null);
  const [panneau, setPanneau] = useState("");   // "" | "notifs" | "cabinet" | "calendrier"
  const [notifs, setNotifs] = useState(null);
  const [cabinets, setCabinets] = useState(null);
  const popRef = useRef(null);
  const initiales = (user.nom_complet || user.email).split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const lien = ({ isActive }) => `side-link${isActive ? " on" : ""}`;

  useEffect(() => {
    if (q.trim().length < 2) { setResultats(null); return undefined; }
    const h = setTimeout(() => {
      rechercherEspace(q.trim()).then(setResultats).catch(() => setResultats({ missions: [], clients: [], documents: [] }));
    }, 300);
    return () => clearTimeout(h);
  }, [q]);

  useEffect(() => {
    const fermer = (e) => { if (popRef.current && !popRef.current.contains(e.target)) { setPanneau(""); setResultats(null); } };
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, []);

  const basculer = (nom) => {
    const suivant = panneau === nom ? "" : nom;
    setPanneau(suivant);
    if (suivant === "notifs" && !notifs) getNotifications().then(setNotifs).catch(() => setNotifs({ items: [], total: 0 }));
    if ((suivant === "cabinet" || suivant === "calendrier") && !cabinets) getCabinets().then(setCabinets).catch(() => setCabinets([]));
    if (suivant === "calendrier" && !notifs) getNotifications().then(setNotifs).catch(() => setNotifs({ items: [], total: 0 }));
  };
  const aller = (to) => { setResultats(null); setQ(""); setPanneau(""); navigate(to); };
  const echeances = (notifs?.items || []).filter((i) => i.type === "echeance");
  const cabinetActuel = (cabinets || []).find((c) => c.actuel);
  return (
    <div className="app-shell">
      <aside className={`app-side${open ? " open" : ""}`}>
        <div className="side-logo"><Logo height={38} pill /></div>
        <nav onClick={() => setOpen(false)}>
          {NAV.map(([to, cle, icone, end]) => (
            <NavLink key={cle} to={to} end={end} className={lien}><Icon d={icone} />{t(cle)}</NavLink>
          ))}
          <div className="side-sep">{pick({ fr: "Compléments", en: "More" }, lang)}</div>
          {NAV_SECONDAIRE.map(([to, cle, icone]) => (
            <NavLink key={cle} to={to} className={lien}><Icon d={icone} />{t(cle)}</NavLink>
          ))}
          <div className="side-sep">{t("nav.cabinet")}</div>
          {/* Écrans rendus par le back (même origine via le proxy) : navigation complète, pas de route React. */}
          {modulesCabinetPour(user.roles).map((m) => (
            <a key={m.href} className="side-link" href={m.href}><Icon d={ICONS[m.icon]} />{pick(m.label, lang)}</a>
          ))}
          <div className="side-sep">{t("nav.inMission")}</div>
          <NavLink to="/espace/modules" className={lien}><Icon d={ICONS.folder} />{pick({ fr: "Modules d'audit", en: "Audit modules" }, lang)}</NavLink>
        </nav>
        <div className="al-side-foot">
          <div className="al-side-user">
            <div className="avatar al-side-avatar">{initiales}</div>
            <div>
              <span className="al-side-user-name">{user.nom_complet || user.email}</span>
              <span className="al-side-user-roles">{user.roles.join(", ")}</span>
            </div>
          </div>
          <button type="button" className="al-lang-btn" onClick={() => setLang(lang === "fr" ? "en" : "fr")} aria-label="Language">{t("lang.switch")}</button>
          <button className="side-out" onClick={logout}><Icon d={ICONS.logout} />{t("nav.logout")}</button>
        </div>
      </aside>
      {open && <div className="app-scrim" onClick={() => setOpen(false)} />}
      <div className="app-main">
        <header className="app-top">
          <button className="burger2" onClick={() => setOpen(true)} aria-label="Menu"><Icon d={ICONS.menu} /></button>
          <div ref={popRef} style={{ display: "contents" }}>
          <div className="top-search" style={{ flex: 1, maxWidth: 380, marginRight: "auto", position: "relative" }}>
            <input type="search" placeholder="Rechercher une mission, un client..." aria-label="Rechercher" value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ width: "100%", padding: "8px 14px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 13.5 }} />
            {resultats && (
              <div style={{ ...menuPop, left: 0, right: "auto", width: "100%" }} role="listbox" aria-label="Résultats de recherche">
                {resultats.missions.length === 0 && resultats.clients.length === 0 && resultats.documents.length === 0 && (
                  <p style={{ margin: 0, padding: "8px 10px", fontSize: 13.5 }} className="muted">Aucun résultat pour « {q} ».</p>)}
                {resultats.missions.map((mm) => (
                  <button key={`m${mm.id}`} type="button" style={menuItem} onClick={() => aller(`/espace/missions/${mm.id}`)}>
                    <b>Mission</b> — {mm.intitule}{mm.client ? <span className="muted"> · {mm.client}</span> : null}
                  </button>))}
                {resultats.clients.map((c) => (
                  <button key={`c${c.id}`} type="button" style={menuItem} onClick={() => aller("/espace/clients")}>
                    <b>Client</b> — {c.raison_sociale}
                  </button>))}
                {resultats.documents.map((d) => (
                  <button key={`d${d.id}`} type="button" style={menuItem} onClick={() => aller("/espace/documents")}>
                    <b>Document</b> — {d.nom}
                  </button>))}
              </div>
            )}
          </div>
          <div className="al-top-actions" style={{ position: "relative" }}>
            <button type="button" className="al-cabinet-select" onClick={() => basculer("cabinet")} aria-haspopup="true" aria-expanded={panneau === "cabinet"}>
              {cabinetActuel ? cabinetActuel.nom : t("nav.cabinetSelect")}<Icon d={ICONS.chevron} size={15} />
            </button>
            <button type="button" className="al-icon-btn" aria-label="Notifications" onClick={() => basculer("notifs")} aria-expanded={panneau === "notifs"}><Icon d={ICONS.bell} /></button>
            <button type="button" className="al-icon-btn" aria-label="Calendrier / Échéances" onClick={() => basculer("calendrier")} aria-expanded={panneau === "calendrier"}><Icon d={ICONS.calendar} /></button>
            {panneau === "cabinet" && (
              <div style={menuPop} role="menu" aria-label="Cabinet">
                <p style={{ margin: "4px 10px 6px", fontSize: 12 }} className="muted">Cabinet de travail</p>
                {(cabinets || []).map((c) => (
                  <p key={c.id} style={{ margin: 0, padding: "8px 10px", fontSize: 13.5 }}>
                    <b>{c.nom}</b>{c.actuel && <span className="badge b-ok" style={{ marginLeft: 8 }}>Actif</span>}
                  </p>))}
                {cabinets && cabinets.length <= 1 && <p style={{ margin: "4px 10px", fontSize: 12.5 }} className="muted">Votre compte n'est rattaché qu'à ce cabinet : aucun changement possible.</p>}
                {!cabinets && <p style={{ margin: "4px 10px", fontSize: 13.5 }} className="muted">Chargement…</p>}
              </div>
            )}
            {panneau === "notifs" && (
              <div style={menuPop} role="menu" aria-label="Notifications">
                <p style={{ margin: "4px 10px 6px", fontSize: 12 }} className="muted">Activité récente du cabinet</p>
                {!notifs && <p style={{ margin: "4px 10px", fontSize: 13.5 }} className="muted">Chargement…</p>}
                {notifs && notifs.items.filter((i) => i.type === "activite").length === 0 && <p style={{ margin: "4px 10px", fontSize: 13.5 }} className="muted">Aucune activité récente.</p>}
                {notifs && notifs.items.filter((i) => i.type === "activite").slice(0, 10).map((n, i) => (
                  <p key={i} style={{ margin: 0, padding: "7px 10px", fontSize: 13.5, borderTop: i ? "1px solid var(--line)" : "none" }}>
                    {n.texte}{n.date && <span className="muted"> · {new Date(n.date).toLocaleDateString("fr-FR")}</span>}
                  </p>))}
              </div>
            )}
            {panneau === "calendrier" && (
              <div style={menuPop} role="menu" aria-label="Échéances">
                <p style={{ margin: "4px 10px 6px", fontSize: 12 }} className="muted">Prochaines échéances</p>
                {!notifs && <p style={{ margin: "4px 10px", fontSize: 13.5 }} className="muted">Chargement…</p>}
                {notifs && echeances.length === 0 && <p style={{ margin: "4px 10px", fontSize: 13.5 }} className="muted">Aucune échéance à venir.</p>}
                {echeances.map((n, i) => (
                  <button key={i} type="button" style={{ ...menuItem, borderTop: i ? "1px solid var(--line)" : "none" }}
                    onClick={() => (n.mission_id ? aller(`/espace/missions/${n.mission_id}?tab=planification`) : setPanneau(""))}>
                    {n.texte}{n.date && <span className="muted"> · {new Date(n.date).toLocaleDateString("fr-FR")}</span>}
                  </button>))}
              </div>
            )}
          </div>
          </div>
          <div className="top-user"><div className="avatar">{initiales}</div>
            <div><b>{user.nom_complet || user.email}</b><small>{user.roles.join(", ")}</small></div></div>
        </header>
        <main className="app-content"><Outlet /></main>
      </div>
    </div>
  );
}
