import { useEffect, useState } from "react";
import useAsync from "../../../components/app/useAsync.js";
import { envoyerMessagePortail, getMessagesPortail, marquerMessagesLus } from "../../../api.js";
import { ErrorBox, Loading } from "../../../components/app/ui.jsx";
import { FIcon, FormAlert, useToast } from "../../../components/app/FormKit.jsx";
import "../../../audit.css";

const date = (iso) => (iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/* Module 19 — Messagerie du portail client (vue cabinet) : échanges avec le client sur cette mission. */
export default function Messages({ m }) {
  const l = useAsync(() => getMessagesPortail(m.id), [m.id]);
  const [corps, setCorps] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [toast, show] = useToast();
  const messages = l.data?.messages || [];

  useEffect(() => {
    if (l.data && l.data.non_lus_cabinet > 0) marquerMessagesLus(m.id).catch(() => {});
  }, [l.data, m.id]);

  const envoyer = async (e) => {
    e.preventDefault();
    if (!corps.trim()) return;
    setBusy(true); setErr("");
    try { await envoyerMessagePortail(m.id, corps.trim()); setCorps(""); await l.reload(); show("Message envoyé au client"); }
    catch (e2) { setErr(e2.message); }
    setBusy(false);
  };

  return (
    <>
      <div className="tab-head"><div><h3>Messagerie client</h3><p className="muted">Échanges avec le client sur cette mission, via son portail. Il voit ces messages dans son espace portail.</p></div></div>
      {toast}
      <FormAlert>{err}</FormAlert>
      {l.loading && !l.data && <Loading />}
      {l.error && <ErrorBox message={l.error} onRetry={l.reload} />}
      {l.data && (
        <div className="app-card">
          <div className="card-h"><h3>Conversation</h3>
            {l.data.non_lus_client > 0 && <span className="chip">{l.data.non_lus_client} message(s) non lu(s) par le client</span>}</div>
          {messages.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16 }}>
              {messages.map((msg) => (
                <div key={msg.id} style={{
                  alignSelf: msg.auteur_role === "cabinet" ? "flex-end" : "flex-start",
                  maxWidth: "75%", background: msg.auteur_role === "cabinet" ? "var(--navy, #16275C)" : "var(--bg)",
                  color: msg.auteur_role === "cabinet" ? "#fff" : "inherit",
                  border: "1px solid var(--line)", borderRadius: 14, padding: "10px 14px",
                }}>
                  <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 4 }}>
                    {msg.auteur_role === "cabinet" ? (msg.auteur_nom || "Cabinet") : (msg.auteur_nom || "Client")} · {date(msg.date)}
                  </div>
                  <div style={{ whiteSpace: "pre-wrap" }}>{msg.corps}</div>
                </div>
              ))}
            </div>
          ) : <div className="empty-tab"><p>Aucun message pour le moment. Écrivez au client : il le verra dans son portail et pourra vous répondre.</p></div>}
          <form onSubmit={envoyer} style={{ display: "flex", gap: 8, padding: 16, borderTop: "1px solid var(--line)" }}>
            <input type="text" value={corps} onChange={(e) => setCorps(e.target.value)} placeholder="Écrire un message au client…"
              aria-label="Message au client"
              style={{ flex: 1, padding: "10px 14px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--bg)", fontSize: 14 }} />
            <button className="btn btn-primary" disabled={busy || !corps.trim()}>{busy ? <><i className="spin" />Envoi…</> : <><FIcon n="arrow" size={16} />&nbsp;Envoyer</>}</button>
          </form>
        </div>
      )}
    </>
  );
}
