import { Fragment, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAsync from "../../components/app/useAsync.js";
import { ajouterVersionDocument, getDocumentsEspace, getVersionsDocument } from "../../api.js";
import { ErrorBox, Loading, Verrou } from "../../components/app/ui.jsx";
import { useToast } from "../../components/app/FormKit.jsx";

const taille = (o) => (o >= 1048576 ? `${(o / 1048576).toFixed(1)} Mo` : o >= 1024 ? `${Math.round(o / 1024)} Ko` : `${o} o`);
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

/* Documents — GED du cabinet (module 16) : dernières versions de toutes les missions, historique et dépôt de nouvelle version. */
export default function Documents() {
  const { data, error, status, loading, reload } = useAsync(getDocumentsEspace);
  const [historique, setHistorique] = useState(null);
  const [versions, setVersions] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [toast, show] = useToast();
  const fileRef = useRef(null);
  const cibleRef = useRef(null);
  const rows = data || [];

  const voirVersions = async (d) => {
    if (historique === d.id) { setHistorique(null); setVersions(null); return; }
    setHistorique(d.id); setVersions(null); setErr("");
    try { setVersions(await getVersionsDocument(d.mission_id, d.id)); } catch (e) { setErr(e.message); }
  };
  const choisirFichier = (d) => { cibleRef.current = d; fileRef.current?.click(); };
  const deposer = async (e) => {
    const f = e.target.files?.[0]; const d = cibleRef.current;
    e.target.value = "";
    if (!f || !d) return;
    setBusy(`v${d.id}`); setErr("");
    try { await ajouterVersionDocument(d.mission_id, d.id, f); await reload(); show(`Nouvelle version de « ${d.nom} » enregistrée`); }
    catch (e2) { setErr(e2.message); }
    setBusy("");
  };

  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Gestion documentaire</p><h1>Documents</h1>
        <p className="muted">Toutes les pièces des missions du cabinet, dernière version en vigueur. Déposez une nouvelle version : l'ancienne reste dans l'historique.</p></div></div>
      {toast}
      <input ref={fileRef} type="file" hidden onChange={deposer} />
      {status === 402 && <Verrou />}
      {error && status !== 402 && <ErrorBox message={error} onRetry={reload} />}
      {err && <p className="alert ko">{err}</p>}
      {loading && !data && <Loading />}
      {data && (
        <div className="app-card">
          <div className="card-h"><h3>Pièces du cabinet</h3><span className="chip">{rows.length} document(s)</span></div>
          {rows.length ? (
            <div className="table-scroll"><table className="app-table">
              <thead><tr><th>Document</th><th>Mission</th><th>Client</th><th className="r">Taille</th><th>Version</th><th>Déposé le</th><th className="r">Actions</th></tr></thead>
              <tbody>{rows.map((d) => (
                <Fragment key={d.id}>
                  <tr>
                    <td><b>{d.nom}</b>{d.type_doc && <span className="tag" style={{ marginLeft: 6 }}>{d.type_doc}</span>}</td>
                    <td><Link to={`/espace/missions/${d.mission_id}`}>{d.mission}</Link></td>
                    <td>{d.client}</td>
                    <td className="r">{taille(d.taille || 0)}</td>
                    <td><span className="badge b-info">v{d.version || 1}</span>{d.nb_versions > 1 && <span className="muted"> ({d.nb_versions} versions)</span>}</td>
                    <td>{date(d.date)}</td>
                    <td className="r"><div className="row-actions">
                      <button type="button" className="btn-mini" disabled={busy === `v${d.id}`} onClick={() => choisirFichier(d)}>{busy === `v${d.id}` ? "Envoi…" : "Nouvelle version"}</button>
                      <button type="button" className="btn-mini" onClick={() => voirVersions(d)}>{historique === d.id ? "Masquer" : "Historique"}</button>
                    </div></td>
                  </tr>
                  {historique === d.id && (
                    <tr key={`${d.id}-hist`}><td colSpan={7} style={{ background: "var(--bg)" }}>
                      {versions === null ? <span className="muted">Chargement de l'historique…</span>
                        : versions.length ? versions.map((v) => (
                          <div key={v.id} style={{ display: "flex", gap: 14, padding: "3px 0" }}>
                            <span className="badge b-none">v{v.version}</span><span>{v.nom}</span>
                            <span className="muted">{taille(v.taille || 0)} · {date(v.date)}</span>
                          </div>))
                        : <span className="muted">Aucune version antérieure.</span>}
                    </td></tr>
                  )}
                </Fragment>
              ))}</tbody></table></div>
          ) : <div className="empty-tab"><p>Aucun document pour le moment. Les pièces déposées dans les missions (onglet Modules, GED) apparaîtront ici.</p></div>}
        </div>
      )}
    </>
  );
}
