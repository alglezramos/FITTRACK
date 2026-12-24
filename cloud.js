// r125 · Sincronización automática: si dos dispositivos cambiaron el mismo dato, gana el cambio más reciente
// (sin preguntar) y la app revisa la nube cada minuto y al volver a la pestaña.
// r122 · Nube (Supabase): respaldo y sincronización entre dispositivos.
// La app sigue guardando primero en este dispositivo (funciona sin conexión);
// cuando hay sesión, cada cambio se sube a la nube y al abrir se baja lo más nuevo.
// Si dos dispositivos cambiaron cosas distintas, se combinan (misma lógica que entre pestañas).
// Si cambiaron el mismo dato, se pregunta cuál conservar. Las fotos propias de alimentos no se suben.
(function (g) {
  const URL_BASE = "https://ckfmysufhrtnzgnsxfdy.supabase.co";
  const KEY = "sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI";
  const STATE = "fittrack.data.v2.nube";
  const PARTS = ["program", "strength"];
  const parse = (s) => { try { return JSON.parse(s || "null"); } catch { return null; } };
  const load = () => { try { return parse(localStorage.getItem(STATE)) || {}; } catch { return {}; } };
  let st = load();
  const save = () => { try { localStorage.setItem(STATE, JSON.stringify(st)); } catch {} };
  const reloadState = () => { st = load(); };
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const stable = (v) =>
    Array.isArray(v) ? "[" + v.map(stable).join(",") + "]"
    : isObj(v) ? "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}"
    : v == null ? "null" : JSON.stringify(v);
  const pick = (o) => ({ program: o?.program ?? null, strength: o?.strength ?? null });
  const local = () => ({ program: g.FitStore.get("program"), strength: g.FitStore.get("strength") });
  const same = (a, b) => stable(pick(a)) === stable(pick(b));
  const device = () => (/iPhone|Android|Mobile/i.test(navigator.userAgent || "") ? "celular" : "computadora");
  let status = { text: "", kind: "" }, busy = null, timer = null, applying = false;

  // ---------- Autenticación (REST de Supabase, sin librerías) ----------
  const authFetch = async (path, body) => {
    const r = await fetch(URL_BASE + "/auth/v1/" + path, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.msg || j.error_description || j.message || "Error " + r.status);
    return j;
  };
  const keepSession = (j) => {
    st.session = {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      user: { id: j.user?.id, email: j.user?.email },
    };
    save();
  };
  const token = async () => {
    reloadState();
    const s = st.session;
    if (!s) throw Object.assign(Error("Sin sesión"), { noSession: true });
    if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
    try {
      keepSession(await authFetch("token?grant_type=refresh_token", { refresh_token: s.refresh_token }));
    } catch (e) {
      // Sin conexión (o fallo de red): se conserva la sesión y se reintenta después.
      if (navigator.onLine === false || e instanceof TypeError) throw e;
      delete st.session; save(); render();
      throw Object.assign(Error("La sesión venció: vuelve a entrar"), { noSession: true });
    }
    return st.session.access_token;
  };
  const rest = async (method, query, body, prefer) => {
    const r = await fetch(URL_BASE + "/rest/v1/evo_state" + query, {
      method,
      headers: {
        apikey: KEY,
        Authorization: "Bearer " + (await token()),
        "Content-Type": "application/json",
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Error((j && (j.message || j.hint)) || "Error " + r.status);
    return j;
  };

  // ---------- Sincronización ----------
  const setStatus = (text, kind = "") => { status = { text, kind }; render(); };
  const applyRemote = (row) => {
    applying = true;
    try { g.FitStore.replaceAll(pick(row)); } finally { applying = false; }
    st.cloudRev = row.cloud_rev;
    st.base = JSON.stringify(pick(row));
    st.dirty = false;
    st.lastSync = new Date().toISOString();
    save();
    try { sessionStorage.setItem("fittrack.data.v2.aviso", "☁️ Actualizado con lo último de la nube"); } catch {}
    setTimeout(() => location.reload(), 50);
  };
  const markSynced = (row, data) => {
    st.cloudRev = row.cloud_rev;
    st.base = JSON.stringify(pick(data));
    st.dirty = false;
    st.lastSync = new Date().toISOString();
    save();
    setStatus("Sincronizado · al día con lo más reciente", "ok");
    const el = document.getElementById("saveState");
    if (el && /Guardado/.test(el.textContent)) { el.className = "save-state ok"; el.textContent = "☁️ Guardado y sincronizado"; }
  };
  // r131: nunca se sube ni se aplica algo que la app no podría volver a abrir.
  const check = (d, where) => {
    if (!d.program || !g.FitCore?.validate || !g.FitCalendar?.migrate) return;
    try { g.FitCore.validate(g.FitCalendar.migrate(JSON.parse(JSON.stringify(d.program)))); }
    catch (e) { throw Error(`datos no válidos en ${where} (${e.message})`); }
  };
  // r131: separa metas del año y objetivos si otro dispositivo con una versión anterior los subió mezclados,
  // y conserva las metas del año si esa versión las subió sin ellas.
  const repair = (row, mine) => {
    let program = g.FitStore.splitGoals(row.program, mine.program);
    if (program && !program.yearGoals && mine.program?.yearGoals) program = { ...program, yearGoals: mine.program.yearGoals };
    if(program && mine.program){
      if(!program.evoChallenges && mine.program.evoChallenges) program={...program,evoChallenges:mine.program.evoChallenges};
      if(window.EvoMissions&&(program.evoAwards||mine.program.evoAwards)) program={...program,evoAwards:EvoMissions.mergeAwards(program.evoAwards,mine.program.evoAwards)};
    }
    const strength=row.strength&&mine.strength?.workoutHistory&&!row.strength.workoutHistory?{...row.strength,workoutHistory:mine.strength.workoutHistory}:row.strength;
    return { ...row, program, strength };
  };
  const push = async (data, expectedRev) => {
    check(data, "este dispositivo");
    const body = { ...pick(data), device: device() };
    if (expectedRev == null) {
      const rows = await rest("POST", "", body, "return=representation");
      return rows[0];
    }
    const rows = await rest("PATCH", `?user_id=eq.${st.session.user.id}&cloud_rev=eq.${expectedRev}`, body, "return=representation");
    return rows[0] || null; // null = otro dispositivo subió antes
  };
  // Combinación de tres vías dato por dato; si ambos lados cambiaron el mismo dato, gana el más reciente.
  const sk = (v) => (v === undefined ? "~" : stable(v));
  const byId = (a) => Array.isArray(a) && a.every((x) => isObj(x) && typeof x.id === "string") && new Set(a.map((x) => x.id)).size === a.length;
  const merge3 = (base, ours, theirs, oursWins) => {
    const so = sk(ours), sth = sk(theirs);
    if (so === sth) return ours;
    const sb = sk(base);
    if (sb === so) return theirs;
    if (sb === sth) return ours;
    if (isObj(ours) && isObj(theirs)) {
      const b = isObj(base) ? base : {}, out = {};
      for (const k of new Set([...Object.keys(b), ...Object.keys(theirs), ...Object.keys(ours)])) {
        const v = merge3(b[k], ours[k], theirs[k], oursWins);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (byId(ours) && byId(theirs) && (base === undefined || byId(base))) {
      const map = (a) => Object.fromEntries((a || []).map((x) => [x.id, x]));
      const m = merge3(map(base), map(ours), map(theirs), oursWins);
      const first = oursWins ? ours : theirs, second = oursWins ? theirs : ours;
      const order = [...first.map((x) => x.id), ...second.map((x) => x.id).filter((id) => !first.some((x) => x.id === id))];
      return order.filter((id) => m[id] !== undefined).map((id) => m[id]);
    }
    return oursWins ? ours : theirs; // mismo dato cambiado en los dos lados: el más reciente
  };
  const merge = (base, ours, theirs, oursWins) => {
    const out = {};
    for (const p of PARTS) out[p] = merge3(base?.[p] ?? undefined, ours[p] ?? undefined, theirs[p] ?? undefined, oursWins) ?? null;
    return out;
  };
  // Sin registros propios: un dispositivo recién instalado (solo valores por defecto) adopta la nube.
  const filled = (v) => v && typeof v === "object" && Object.keys(v).length > 0;
  const isEmpty = (d) => {
    const p = d.program || {}, s = d.strength || {};
    return !filled(p.evoChallenges) && !filled(p.evoAwards) && !(p.injuries || []).length && !(p.inbody || []).length && !filled(p.diary) && !(p.sessions || []).length && !filled(p.weeks) && !filled(s.sets) && !filled(s.weights) && !filled(s.completed) && !filled(s.completedDates) && !(s.workoutHistory||[]).length;
  };

  const syncOnce = async () => {
    reloadState();
    if (!st.session) return;
    if (g.FitStore.isLocked()) return setStatus("Datos locales bloqueados: no se sincroniza", "fail");
    if (navigator.onLine === false) return setStatus(st.dirty ? "Sin conexión · cambios pendientes de subir" : "Sin conexión", "");
    setStatus("Sincronizando…");
    const rows = await rest("GET", `?user_id=eq.${st.session.user.id}&select=program,strength,cloud_rev,updated_at,device`);
    const mine = local();
    const remote = rows[0] && repair(rows[0], mine);
    const repaired = !!remote && !same(rows[0], remote); // la nube necesita la versión corregida
    const base = parse(st.base);
    if (base) base.program = g.FitStore.splitGoals(base.program, mine.program);
    if (!remote) {
      if (isEmpty(mine)) return setStatus("Nube vacía", "");
      const row = await push(mine, null);
      return markSynced(row, mine);
    }
    if (st.cloudRev === remote.cloud_rev) {
      if (!st.dirty && !repaired && same(mine, base)) return markSynced(remote, mine);
      const row = await push(mine, remote.cloud_rev);
      if (row) return markSynced(row, mine);
      return syncOnce(); // otro dispositivo subió justo antes
    }
    // La nube cambió desde la última vez (u este dispositivo nunca se sincronizó).
    check(remote, "la nube");
    const adopt = async () => {
      if (!repaired) return applyRemote(remote);
      const row = await push(remote, remote.cloud_rev);
      return row ? applyRemote({ ...remote, cloud_rev: row.cloud_rev }) : syncOnce();
    };
    if (same(mine, remote)) {
      if (!repaired) return markSynced(remote, mine);
      const row = await push(mine, remote.cloud_rev);
      return row ? markSynced(row, mine) : syncOnce();
    }
    const localChanged = st.cloudRev == null ? !isEmpty(mine) : st.dirty || !same(mine, base);
    if (!localChanged) return adopt();
    // Los dos lados cambiaron: se combina y, donde chocan, gana el cambio más reciente.
    const remoteAt = Date.parse(remote.updated_at) || 0;
    const oursWins = (st.localAt || 0) > remoteAt;
    const merged = merge(st.cloudRev == null ? undefined : base, mine, pick(remote), oursWins);
    if (same(merged, remote)) return adopt();
    const row = await push(merged, remote.cloud_rev);
    if (!row) return syncOnce();
    if (same(merged, mine)) return markSynced(row, mine);
    applyRemote({ ...merged, cloud_rev: row.cloud_rev });
  };
  const sync = () => {
    if (busy) { busy.again = true; return busy.p; }
    busy = { again: false };
    busy.p = (async () => {
      try {
        do { busy.again = false; await syncOnce(); } while (busy.again);
      } catch (e) {
        setStatus(e.noSession ? e.message : "No se pudo sincronizar: " + (e.message || e) + (st.dirty ? " · los cambios quedan pendientes" : ""), "fail");
      } finally { busy = null; }
    })();
    return busy.p;
  };
  const schedule = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(sync, ms); };

  // Cada guardado local marca cambios pendientes y programa la subida.
  g.addEventListener?.("evo:saved", () => {
    if (applying) return;
    reloadState();
    if (!st.session) return;
    st.dirty = true; st.localAt = Date.now(); save();
    schedule();
  });
  g.addEventListener?.("online", () => schedule(500));
  g.addEventListener?.("focus", () => schedule(300));
  // Revisa la nube cada minuto mientras la app está abierta (sin interrumpir si estás escribiendo).
  setInterval(() => {
    if (document.hidden || busy || !load().session) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    sync();
  }, 60000);
  document.addEventListener?.("visibilitychange", () => {
    if (document.hidden) { if (st.dirty && timer) { clearTimeout(timer); sync(); } }
    else schedule(300);
  });

  // ---------- Interfaz (Perfil › Nube) ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const when = (iso) => iso ? new Date(iso).toLocaleString("es-CR", { dateStyle: "short", timeStyle: "short" }) : "nunca";
  function render() {
    const el = document.getElementById("cloudCard");
    if (!el) return;
    reloadState();
    const s = st.session;
    const msg = status.text ? `<p class="tiny cloud-status ${status.kind}" role="status">${esc(status.text)}</p>` : "";
    if (!s) {
      el.innerHTML = `<p class="pf-lead">Entra con tu cuenta para respaldar tus registros en la nube y verlos igual en el celular y la computadora.</p>
        <form id="cloudLogin" class="fields pf-grid">
          <label>Correo <input name="email" type="email" autocomplete="username" required></label>
          <label>Contraseña <input name="password" type="password" autocomplete="current-password" minlength="6" required></label>
          <div class="cloud-actions"><button class="primary" type="submit" data-cloud-act="in">Entrar</button>
          <button type="submit" data-cloud-act="up">Crear cuenta</button></div>
        </form>${msg}`;
      return;
    }
    el.innerHTML = `<p class="pf-lead">Conectado como <b>${esc(s.user?.email)}</b>.</p>
      <p class="tiny">Última sincronización: ${when(st.lastSync)}${st.dirty ? " · hay cambios pendientes de subir" : ""}</p>${msg}
      <p class="tiny">Se sincroniza sola. Si dos dispositivos cambian el mismo dato, se queda el cambio más reciente (la versión anterior queda en la copia diaria de la nube).</p>
      <div class="cloud-actions"><button type="button" data-cloud="now">Sincronizar ahora</button>
      <button type="button" data-cloud="out">Cerrar sesión</button></div>`;
  }
  document.addEventListener?.("submit", async (e) => {
    if (e.target.id !== "cloudLogin") return;
    e.preventDefault();
    const f = e.target, act = e.submitter?.dataset.cloudAct || "in";
    const email = f.email.value.trim(), password = f.password.value;
    setStatus(act === "up" ? "Creando cuenta…" : "Entrando…");
    try {
      if (act === "up") {
        const j = await authFetch("signup", { email, password });
        if (!j.access_token) return setStatus("Cuenta creada. Confírmala con el enlace del correo y luego entra.", "ok");
        keepSession(j);
      } else keepSession(await authFetch("token?grant_type=password", { email, password }));
      st.cloudRev = undefined; st.base = undefined; st.dirty = false; save();
      setStatus("Sesión iniciada");
      sync();
    } catch (err) {
      setStatus(/invalid login/i.test(err.message) ? "Correo o contraseña incorrectos" : /not confirmed/i.test(err.message) ? "Falta confirmar el correo" : err.message, "fail");
    }
  });
  document.addEventListener?.("click", async (e) => {
    const b = e.target.closest?.("[data-cloud]");
    if (!b) return;
    const a = b.dataset.cloud;
    if (a === "now") return sync();
    if (a === "out") {
      if (st.dirty && !confirm("Hay cambios sin subir. Si cierras sesión, solo quedarán en este dispositivo. ¿Cerrar sesión?")) return;
      st = {}; save(); status = { text: "", kind: "" }; render();
      return;
    }
  });
  const start = () => { render(); if (load().session) schedule(800); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  g.FitCloud = { sync, token, state: () => ({ ...load(), session: !!load().session }), _merge: merge };
})(window);
