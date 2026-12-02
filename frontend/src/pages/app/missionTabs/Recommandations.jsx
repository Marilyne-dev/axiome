import { useState } from "react";
import useAsync from "../../../components/app/useAsync.js";
import { creerRecommandation, getRecommandations, statutRecommandation, supprimerRecommandation } from "../../../api.js";
import { ErrorBox, Loading } from "../../../components/app/ui.jsx";
import { FIcon, FormAlert, useToast } from "../../../components/app/FormKit.jsx";
import QuickAdd from "./QuickAdd.jsx";
import "../../../audit.css";

const STATUTS = {
  ouverte: ["Ouverte", "info"],
  en_cours: ["En cours", "warn"],
  mise_en_oeuvre: ["Mise en œuvre", "warn"],
  cloturee: ["Clôturée", "ok"],
};
const PRIORITES = [["basse", "Basse"], ["normale", "Normale"], ["haute", "Haute"]];
const libPrio = (p) => (PRIORITES.find(([k]) => k === p) || [, p])[1];
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

/* Module 24 — Recommandations : constats, plans d'action, responsables, échéances, suivi d'état. */
export default function Recommandations({ m }) {
  const l = useAsync(() => getRecommandations(m.id), [m.id]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [aSupprimer, setASupprimer] = useState(0);
  const [toast, show] = useToast();
  const rows = l.data || [];
  const nb = (s) => rows.filter((r) => r.statut === s).length;
  const enRetard = (r) => r.statut !== "cloturee" && r.echeance && r.echeance < new Date().toISOString().slice(0, 10);

  const agir = async (cle, fn, msg) => {
    setBusy(cle); setErr("");
    try { await fn(); await l.reload(); if (msg) show(msg); } catch (e) { setErr(e.message); }
    setBusy(""); setASupprimer(0);
  };

  return (
    <>
      <div className="tab-head"><div><h3>Recommandations</h3><p className="muted">Suivi des recommandations de la mission : constat, plan d'action, responsable, échéance et état d'avancement.</p></div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}><FIcon n="plus" size={16} />&nbsp;Nouvelle recommandation</button></div>
      <QuickAdd open={open} onClose={() => setOpen(false)} tone="blue" icon="file" formId="form-recommandation" title="Nouvelle recommandation"
        subtitle="Décrivez le constat et la recommandation : elle démarre à l'état « Ouverte »."
        submitLabel="Enregistrer la recommandation"
        initial={{ constat: "", recommandation: "", plan_action: "", priorite: "normale", responsable: "", echeance: "" }}
        fields={[
          { k: "constat", label: "Constat", icon: "eye", required: true, hint: "Ce qui a été observé pendant la mission" },
          { k: "recommandation", label: "Recommandation", icon: "file", required: true },
          { k: "plan_action", label: "Plan d'action", icon: "check" },
          { k: "responsable", label: "Responsable", icon: "users" },
          { k: "priorite", label: "Priorité", type: "select", icon: "tag", options: PRIORITES },
          { k: "echeance", label: "Échéance", type: "date", icon: "calendar" },
        ]}
        onSubmit={(f) => creerRecommandation(m.id, {
          constat: f.constat.trim(), recommandation: f.recommandation.trim(),
          plan_action: (f.plan_action || "").trim(), priorite: f.priorite || "normale",
          responsable: (f.responsable || "").trim(), echeance: f.echeance || null,
        })}
        onDone={() => { setOpen(false); l.reload(); show("Recommandation enregistrée"); }} />
      {toast}
      <FormAlert>{err}</FormAlert>
      {l.loading && !l.data && <Loading />}
      {l.error && <ErrorBox message={l.error} onRetry={l.reload} />}
      {l.data && (
        <>
          <div className="circ-kpis">
            <div className="ck"><span>Total</span><b>{rows.length}</b></div>
            <div className="ck"><span>Ouvertes</span><b>{nb("ouverte")}</b></div>
            <div className="ck"><span>En cours / mise en œuvre</span><b>{nb("en_cours") + nb("mise_en_oeuvre")}</b></div>
            <div className="ck ck-ok"><span>Clôturées</span><b>{nb("cloturee")}</b></div>
          </div>
          <div className="app-card">
            <div className="card-h"><h3>Plans d'action</h3>{rows.length > 0 && <span className="chip">{nb("cloturee")} / {rows.length} clôturées</span>}</div>
            {rows.length ? (
              <div className="table-scroll"><table className="app-table">
                <thead><tr><th>Constat → recommandation</th><th>Priorité</th><th>Responsable</th><th>Échéance</th><th>Statut</th><th className="r">Actions</th></tr></thead>
                <tbody>{rows.map((r) => {
                  const [lib, tone] = STATUTS[r.statut] || [r.statut, "none"];
                  return (
                    <tr key={r.id}>
                      <td><b>{r.constat}</b><br /><span className="muted">{r.recommandation}</span>
                        {r.plan_action && <><br /><span className="muted">Plan : {r.plan_action}</span></>}</td>
                      <td><span className="tag">{libPrio(r.priorite)}</span></td>
                      <td>{r.responsable || "—"}</td>
                      <td>{date(r.echeance)}{enRetard(r) && <span className="badge b-ko" style={{ marginLeft: 6 }}>En retard</span>}</td>
                      <td><span className={`badge b-${tone}`}>{lib}</span></td>
                      <td className="r"><div className="row-actions">
                        {r.statut === "ouverte" && <button type="button" className="btn-mini" disabled={!!busy} onClick={() => agir(`e${r.id}`, () => statutRecommandation(m.id, r.id, "en_cours"), "Recommandation en cours")}>Commencer</button>}
                        {r.statut === "en_cours" && <button type="button" className="btn-mini" disabled={!!busy} onClick={() => agir(`e${r.id}`, () => statutRecommandation(m.id, r.id, "mise_en_oeuvre"), "Recommandation en mise en œuvre")}>Mettre en œuvre</button>}
                        {r.statut !== "cloturee" && <button type="button" className="btn-mini ok" disabled={!!busy} onClick={() => agir(`e${r.id}`, () => statutRecommandation(m.id, r.id, "cloturee"), "Recommandation clôturée")}>Clôturer</button>}
                        {aSupprimer === r.id
                          ? <><button type="button" className="btn-mini danger" disabled={!!busy} onClick={() => agir(`s${r.id}`, () => supprimerRecommandation(m.id, r.id), "Recommandation supprimée")}>Confirmer</button>
                              <button type="button" className="btn-mini" onClick={() => setASupprimer(0)}>Annuler</button></>
                          : <button type="button" className="btn-mini danger" disabled={!!busy} onClick={() => setASupprimer(r.id)}>Supprimer</button>}
                      </div></td>
                    </tr>);
                })}</tbody></table></div>
            ) : <div className="empty-tab"><p>Aucune recommandation pour cette mission. Cliquez sur « Nouvelle recommandation » pour ouvrir un plan d'action.</p></div>}
          </div>
        </>)}
    </>
  );
}
