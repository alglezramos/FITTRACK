// EVÓ · Conexión con Whoop (API v2, OAuth 2.0).
// - POST {action:"status"|"connect"|"data"|"disconnect"} con la sesión de EVÓ (Authorization: Bearer <token de Supabase>).
// - GET ?code=…&state=… : vuelta desde Whoop después de autorizar (sin sesión; se identifica por «state»).
// Secrets: WHOOP_CLIENT_ID y WHOOP_CLIENT_SECRET. Opcional: EVO_APP_URL (por defecto la app en GitHub Pages).
// Los tokens viven en la tabla whoop_link (RLS sin políticas: solo esta función, con la service role, los ve).
// Se publica con verify_jwt = false porque Whoop vuelve con una redirección del navegador; los POST validan la sesión aquí.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SB = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const APP = Deno.env.get("EVO_APP_URL") || "https://alglezramos.github.io/FITTRACK/";
const AUTH_URL = "https://api.prod.whoop.com/oauth/oauth2/auth";
const TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";
const API = "https://api.prod.whoop.com/developer/v2";
const SCOPES = "offline read:cycles read:recovery read:sleep read:workout read:profile";
const SELF = `${SB}/functions/v1/whoop`; // redirect URI que hay que registrar en developer.whoop.com

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const back = (q: string) => Response.redirect(APP + (APP.includes("?") ? "&" : "?") + q, 302);
const env = (n: string) => (Deno.env.get(n) || "").trim();

// ---------- Tabla whoop_link (REST con service role) ----------
const db = async (method: string, query: string, body?: unknown) => {
  const r = await fetch(`${SB}/rest/v1/whoop_link${query}`, {
    method,
    headers: {
      apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json",
      Prefer: method === "POST" ? "resolution=merge-duplicates,return=representation" : "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Error("db " + r.status + " " + JSON.stringify(j)?.slice(0, 200));
  return j as Record<string, unknown>[];
};
const getLink = async (uid: string) => (await db("GET", `?user_id=eq.${uid}&select=*`))[0] || null;
const upsert = (row: Record<string, unknown>) => db("POST", "?on_conflict=user_id", { ...row, updated_at: new Date().toISOString() });

// ---------- OAuth ----------
const tokenCall = async (params: Record<string, string>) => {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: env("WHOOP_CLIENT_ID"), client_secret: env("WHOOP_CLIENT_SECRET") }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Error("Whoop rechazó el token (" + r.status + "): " + (j.error_description || j.error || ""));
  return j as { access_token: string; refresh_token?: string; expires_in?: number };
};
const keep = async (uid: string, t: { access_token: string; refresh_token?: string; expires_in?: number }, prevRefresh?: unknown) =>
  upsert({
    user_id: uid,
    access_token: t.access_token,
    refresh_token: t.refresh_token || prevRefresh || null,
    expires_at: new Date(Date.now() + (t.expires_in || 3600) * 1000).toISOString(),
  });
async function accessToken(uid: string) {
  const link = await getLink(uid);
  if (!link?.refresh_token && !link?.access_token) return null;
  if (link.access_token && Date.parse(String(link.expires_at)) - 60_000 > Date.now()) return String(link.access_token);
  const t = await tokenCall({ grant_type: "refresh_token", refresh_token: String(link.refresh_token), scope: "offline" });
  await keep(uid, t, link.refresh_token);
  return t.access_token;
}

// ---------- Datos ----------
type Rec = Record<string, any>;
async function all(token: string, path: string, start: string, end: string) {
  const out: Rec[] = [];
  let next = "";
  for (let page = 0; page < 6; page++) {
    const q = new URLSearchParams({ limit: "25", start, end, ...(next ? { nextToken: next } : {}) });
    const r = await fetch(`${API}${path}?${q}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) throw Object.assign(Error("Whoop pidió volver a conectar"), { relink: true });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(`Whoop ${path} respondió ${r.status}`);
    out.push(...(j.records || []));
    next = j.next_token || "";
    if (!next) break;
  }
  return out;
}
// Día al que pertenece un ciclo: hora local del inicio (suele ser al dormirse) + 8 h.
const dayOf = (iso: string, off = "+00:00") => {
  const m = /^([+-])(\d\d):?(\d\d)$/.exec(off || "+00:00");
  const mins = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(Date.parse(iso) + (mins + 8 * 60) * 60_000).toISOString().slice(0, 10);
};
const r1 = (n: number) => Math.round(n * 10) / 10;

async function data(uid: string, days: number) {
  const token = await accessToken(uid);
  if (!token) return { connected: false, days: [] };
  const end = new Date(Date.now() + 86400_000).toISOString();
  const start = new Date(Date.now() - (days + 1) * 86400_000).toISOString();
  const [cycles, recs, sleeps] = await Promise.all([
    all(token, "/cycle", start, end),
    all(token, "/recovery", start, end).catch(() => []),
    all(token, "/activity/sleep", start, end).catch(() => []),
  ]);
  const recBy = new Map(recs.map((r) => [String(r.cycle_id), r]));
  const sleepBy = new Map<string, Rec>();
  for (const s of sleeps) if (!s.nap && s.cycle_id != null) sleepBy.set(String(s.cycle_id), s);
  const outDays = cycles
    .filter((c) => c.score_state === "SCORED" && c.score)
    .map((c) => {
      const rec = recBy.get(String(c.id))?.score, sl = sleepBy.get(String(c.id))?.score, st = sl?.stage_summary;
      const asleep = st ? (st.total_in_bed_time_milli - st.total_awake_time_milli) / 3_600_000 : null;
      return {
        date: dayOf(c.start, c.timezone_offset),
        kcal: Math.round((c.score.kilojoule || 0) / 4.184),
        strain: r1(c.score.strain || 0),
        steps: (() => { const s = Number(c.step_count ?? c.score?.step_count); return Number.isFinite(s) && s > 0 ? Math.round(s) : null; })(),
        final: !!c.end,
        recovery: rec?.recovery_score ?? null,
        rhr: rec?.resting_heart_rate ?? null,
        hrv: rec?.hrv_rmssd_milli != null ? Math.round(rec.hrv_rmssd_milli) : null,
        sleepH: asleep != null ? r1(asleep) : null,
        sleepPerf: sl?.sleep_performance_percentage ?? null,
      };
    });
  // Si dos ciclos caen en la misma fecha, se queda el más largo/terminado (el de mayor gasto).
  const by = new Map<string, Rec>();
  for (const d of outDays) { const p = by.get(d.date); if (!p || d.kcal > p.kcal) by.set(d.date, d); }
  return { connected: true, days: [...by.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) };
}

// ---------- Sesión de EVÓ ----------
async function userOf(req: Request) {
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { Authorization: req.headers.get("Authorization") || "", apikey: ANON } });
  const u = r.ok ? await r.json().catch(() => null) : null;
  return u?.id ? (u as { id: string; email?: string }) : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);

  // Vuelta desde Whoop.
  if (req.method === "GET") {
    const code = url.searchParams.get("code"), state = url.searchParams.get("state");
    if (url.searchParams.get("error")) return back("whoop=cancelado");
    if (!code || !state) return back("whoop=error");
    try {
      const link = (await db("GET", `?state=eq.${encodeURIComponent(state)}&select=user_id,state_at`))[0];
      if (!link || Date.now() - Date.parse(String(link.state_at)) > 15 * 60_000) return back("whoop=caducado");
      const t = await tokenCall({ grant_type: "authorization_code", code, redirect_uri: SELF });
      await keep(String(link.user_id), t);
      let wid = null;
      try {
        const p = await fetch(`${API}/user/profile/basic`, { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json());
        wid = p?.user_id ?? null;
      } catch { /* opcional */ }
      await upsert({ user_id: link.user_id, state: null, state_at: null, whoop_user_id: wid, connected_at: new Date().toISOString() });
      return back("whoop=ok");
    } catch (e) {
      console.error("callback", String(e));
      return back("whoop=error");
    }
  }

  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const user = await userOf(req);
  if (!user) return json({ error: "Inicia sesión en Perfil › Nube para conectar el Whoop" }, 401);
  let body: { action?: string; days?: number } = {};
  try { body = await req.json(); } catch { /* vacío */ }
  try {
    if (body.action === "status") {
      const link = await getLink(user.id);
      return json({ configured: !!(env("WHOOP_CLIENT_ID") && env("WHOOP_CLIENT_SECRET")), connected: !!link?.refresh_token, connected_at: link?.connected_at || null, redirect_uri: SELF });
    }
    if (body.action === "connect") {
      if (!env("WHOOP_CLIENT_ID") || !env("WHOOP_CLIENT_SECRET")) return json({ error: "Falta configurar WHOOP_CLIENT_ID y WHOOP_CLIENT_SECRET en Supabase" }, 500);
      const state = crypto.randomUUID().replace(/-/g, "");
      await upsert({ user_id: user.id, state, state_at: new Date().toISOString() });
      const q = new URLSearchParams({ client_id: env("WHOOP_CLIENT_ID"), redirect_uri: SELF, response_type: "code", scope: SCOPES, state });
      return json({ url: `${AUTH_URL}?${q}` });
    }
    if (body.action === "data") {
      const days = Math.min(30, Math.max(1, Number(body.days) || 7));
      return json(await data(user.id, days));
    }
    if (body.action === "disconnect") {
      await db("DELETE", `?user_id=eq.${user.id}`);
      return json({ connected: false });
    }
    return json({ error: "Acción no válida" }, 400);
  } catch (e) {
    const relink = !!(e as { relink?: boolean }).relink;
    if (relink) await db("PATCH", `?user_id=eq.${user.id}`, { access_token: null, refresh_token: null }).catch(() => {});
    console.error(body.action, String(e));
    return json({ error: (e as Error).message || "Error con Whoop", relink }, relink ? 409 : 502);
  }
});
