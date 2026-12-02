import { afterEach, describe, expect, it, vi } from "vitest";
import {
  creerRecommandation, getConfirmations, getNotifications, getRecommandations,
  lancerRelancesAuto, rechercherEspace, setSession, statutRecommandation,
} from "../api.js";

const rep = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (k) => headers[k] ?? null },
  json: async () => body, blob: async () => "BLOB",
});

afterEach(() => { vi.unstubAllGlobals(); setSession({ access: null, refresh: null, onChange: () => {}, onExpired: () => {} }); });

describe("nouveaux modules (recommandations, confirmations, en-tête)", () => {
  it("recommandations : liste et création passent par les bonnes routes", async () => {
    const appels = [];
    vi.stubGlobal("fetch", vi.fn(async (url, opts) => { appels.push([url, opts.method]); return rep(200, []); }));
    setSession({ access: "tok" });
    await getRecommandations(7);
    await creerRecommandation(7, { constat: "C", recommandation: "R" });
    await statutRecommandation(7, 3, "cloturee");
    expect(appels).toEqual([
      ["/api/missions/7/recommandations", "GET"],
      ["/api/missions/7/recommandations", "POST"],
      ["/api/missions/7/recommandations/3/statut", "PATCH"],
    ]);
  });

  it("confirmations : la circularisation a ses fonctions API (régression : imports cassés)", async () => {
    const appels = [];
    vi.stubGlobal("fetch", vi.fn(async (url, opts) => { appels.push([url, opts.method]); return rep(200, { relancees: 0 }); }));
    setSession({ access: "tok" });
    await getConfirmations(4);
    await lancerRelancesAuto(4);
    expect(appels).toEqual([
      ["/api/missions/4/confirmations", "GET"],
      ["/api/missions/4/confirmations/relances-automatiques", "POST"],
    ]);
  });

  it("en-tête : recherche et notifications interrogent l'espace", async () => {
    const appels = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => { appels.push(url); return rep(200, {}); }));
    setSession({ access: "tok" });
    await rechercherEspace("alpha");
    await getNotifications();
    expect(appels).toEqual(["/api/espace/recherche?q=alpha", "/api/espace/notifications"]);
  });
});
