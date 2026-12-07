// r126 · Whoop: conexión (Perfil › 7 · Whoop) e importación automática del gasto diario.
// - Necesita la sesión de la nube (Perfil › 6 · Nube). Los tokens del Whoop quedan en el servidor, nunca en el navegador.
// - Al abrir la app (y como máximo cada 30 min) trae los últimos 7 días: kcal → «Whoop kcal» del día, pasos → «Pasos»,
//   y además strain, recuperación, VFC, pulso en reposo y sueño (diary[fecha].whoopInfo).
// - No pisa un valor escrito a mano en un día ya cerrado.
(function (g) {
  const FN = "https://ckfmysufhrtnzgnsxfdy.supabase.co/functions/v1/whoop";
  const KEY = "sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI";
  const LOCAL = "evo.whoop"; // estado de esta pantalla (conectado, última importación); no son registros
  const EVERY = 15 * 60 * 1000;
  const parse = (s) => { try { return JSON.parse(s || "null"); } catch { return null; } };
  const st = () => parse(localStorage.getItem(LOCAL)) || {};
  const put = (o) => { try { localStorage.setItem(LOCAL, JSON.stringify({ ...st(), ...o })); } catch {} };
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const when = (iso) => (iso ? new Date(iso).toLocaleString("es-CR", { dateStyle: "short", timeStyle: "short" }) : "nunca");
  const fmt = (n) => Number(n).toLocaleString("es-CR");
  let msg = { text: "", kind: "" }, busy = false;

  const hasSession = () => !!(g.FitCloud && g.FitCloud.state().session);
  async function call(action, extra = {}) {
    const token = await g.FitCloud.token();
    const r = await fetch(FN, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(j.error || "Error " + r.status), { relink: !!j.relink });
    return j;
  }

  // Vuelca los días del Whoop en el diario. Devuelve cuántos días cambiaron. Pura sobre «program» (se prueba aparte).
  function applyDays(program, days) {
    const p = program || {};
    p.diary ??= {};
    let changed = 0;
    for (const w of days || []) {
      if (!w || !/^\d{4}-\d{2}-\d{2}$/.test(w.date) || !(w.kcal > 0)) continue;
      const before = JSON.stringify(p.diary[w.date] || null);
      const d = (p.diary[w.date] ||= { meals: [], whoop: "", steps: "", extras: "", closed: false });
      const manualClosed = d.closed && d.whoop !== "" && d.whoop != null && d.whoopSrc !== "api";
      if (!manualClosed) { d.whoop = w.kcal; d.whoopSrc = "api"; }
      // r128: pasos del Whoop (step_count del ciclo), con la misma regla: no pisa pasos escritos a mano en un día cerrado.
      const manualSteps = d.closed && d.steps !== "" && d.steps != null && d.stepsSrc !== "api";
      if (w.steps > 0 && !manualSteps) { d.steps = w.steps; d.stepsSrc = "api"; }
      d.whoopInfo = { strain: w.strain, final: !!w.final, recovery: w.recovery, rhr: w.rhr, hrv: w.hrv, sleepH: w.sleepH, sleepPerf: w.sleepPerf };
      for (const k of Object.keys(d.whoopInfo)) if (d.whoopInfo[k] == null) delete d.whoopInfo[k];
      if (JSON.stringify(d) !== before) changed++;
    }
    return changed;
  }

  // r130: vuelve a aplicar la última lectura del Whoop (sin red). Si la sincronización con otro dispositivo
  // trajo valores viejos, se corrigen al momento en vez de esperar la próxima importación.
  function reapply() {
    const days = st().lastDays;
    if (!st().connected || !Array.isArray(days) || !days.length || !g.fitUpdateProgram) return 0;
    let n = 0;
    // Días en curso: solo si el valor guardado no viene ya del Whoop (otro dispositivo pudo importar uno más nuevo).
    try { n = g.fitUpdateProgram((p) => applyDays(p, days.filter((w) => w.final || ((p.diary || {})[w.date] || {}).whoopSrc !== "api"))); } catch {}
    return n;
  }
  async function importNow(force = false) {
    if (busy || !hasSession() || !st().connected) return;
    if (!force && Date.now() - (Date.parse(st().lastImport || 0) || 0) < EVERY) return;
    busy = true;
    if (force) setMsg("Importando del Whoop…");
    try {
      const r = await call("data", { days: 7 });
      if (!r.connected) { put({ connected: false }); setMsg("El Whoop no está conectado.", "fail"); return; }
      let n = 0;
      if (g.fitUpdateProgram) n = g.fitUpdateProgram((p) => applyDays(p, r.days));
      else {
        const p = g.FitStore.get("program") || {};
        n = applyDays(p, r.days);
        if (n && !g.FitStore.isLocked()) g.FitStore.set("program", p);
      }
      put({ lastImport: new Date().toISOString(), lastDays: r.days });
      const today = r.days[r.days.length - 1];
      setMsg(n ? `Actualizados ${n} día${n === 1 ? "" : "s"}` + (today ? ` · último: ${fmt(today.kcal)} kcal${today.final ? "" : " (día en curso)"}` : "") : "Sin cambios: ya estaba al día", "ok");
      if (n) g.EvoInteraction?.toast("⌚ Whoop actualizado" + (today ? ": " + fmt(today.kcal) + " kcal" : ""));
    } catch (e) {
      if (e.relink) put({ connected: false });
      setMsg(e.relink ? "El Whoop pidió volver a conectar." : "No se pudo importar: " + e.message, "fail");
    } finally { busy = false; render(); }
  }

  function setMsg(text, kind = "") { msg = { text, kind }; render(); }
  function render() {
    const el = document.getElementById("whoopCard");
    if (!el) return;
    const s = st();
    const m = msg.text ? `<p class="tiny cloud-status ${msg.kind}" role="status">${esc(msg.text)}</p>` : "";
    if (!hasSession()) { el.innerHTML = `<p class="pf-lead">Primero entra con tu cuenta en <b>6 · Nube</b>; luego conecta el Whoop aquí.</p>${m}`; return; }
    el.innerHTML = s.connected
      ? `<p class="pf-lead">✓ Whoop conectado. El gasto y los pasos del día se cargan solos al abrir la app (máximo cada 15 min), con strain, recuperación y sueño.</p>
         <p class="tiny">Última importación: ${when(s.lastImport)}</p>${m}
         <div class="cloud-actions"><button type="button" data-whoop="import">Importar ahora</button><button type="button" data-whoop="off">Desconectar</button></div>`
      : `<p class="pf-lead">Conecta tu Whoop para que las calorías gastadas, los pasos, el strain, la recuperación y el sueño se carguen solos cada día.</p>${m}
         <div class="cloud-actions"><button type="button" class="primary" data-whoop="on">Conectar Whoop</button></div>`;
  }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-whoop]");
    if (!b) return;
    const a = b.dataset.whoop;
    try {
      if (a === "on") {
        setMsg("Abriendo Whoop…");
        const r = await call("connect");
        location.href = r.url;
      } else if (a === "import") await importNow(true);
      else if (a === "off") {
        if (!confirm("¿Desconectar el Whoop? Lo ya importado se queda en tus registros.")) return;
        await call("disconnect");
        put({ connected: false });
        setMsg("Whoop desconectado.");
      }
    } catch (err) { setMsg(err.message, "fail"); }
  });

  // Vuelta desde la autorización del Whoop: ?whoop=ok|cancelado|caducado|error
  function handleReturn() {
    const q = new URLSearchParams(location.search), r = q.get("whoop");
    if (!r) return;
    q.delete("whoop");
    try { history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); } catch {}
    if (r === "ok") { put({ connected: true, lastImport: null }); msg = { text: "✓ Whoop conectado. Importando…", kind: "ok" }; g.EvoInteraction?.toast("⌚ Whoop conectado"); }
    else msg = { text: { cancelado: "Conexión cancelada.", caducado: "El enlace caducó; vuelve a intentarlo.", error: "Whoop no pudo conectar. Revisa la configuración y reintenta." }[r] || "", kind: "fail" };
  }
  async function refreshStatus() {
    if (!hasSession()) return;
    try { const s = await call("status"); put({ connected: !!s.connected }); render(); } catch {}
  }
  const start = () => {
    handleReturn();
    render();
    reapply();
    if (hasSession()) refreshStatus().then(() => importNow(false));
  };
  // Al entrar o salir de la nube cambia lo que se puede hacer aquí.
  document.addEventListener("submit", (e) => { if (e.target.id === "cloudLogin") setTimeout(() => { render(); refreshStatus(); }, 2500); });
  document.addEventListener("click", (e) => { if (e.target.closest?.('[data-cloud="out"]')) setTimeout(render, 50); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { reapply(); importNow(false); } });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else setTimeout(start, 0);
  g.EvoWhoop = { importNow, reapply, _applyDays: applyDays };
})(typeof window !== "undefined" ? window : globalThis);
