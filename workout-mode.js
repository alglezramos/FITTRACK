// r126 · Modo entrenando: pantalla completa, un ejercicio a la vez, pensada para usar con una mano en el gimnasio.
// - Peso y repeticiones ya puestos: lo de hoy, o la sugerencia de carga, o la sesión anterior.
// - «✓ Serie hecha» guarda la serie (misma lógica que las tarjetas de Entreno) y arranca solo el descanso.
// - Al terminar un ejercicio pasa al siguiente pendiente. La pantalla se mantiene encendida mientras está abierto.
(function (g) {
  const REST_KEY = "evo.descanso"; // preferencia de esta pantalla (segundos), no es un registro
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const r1 = (n) => Math.round(n * 10) / 10;

  // Valores por defecto de la próxima serie. Pura (se prueba en tests/workout-mode.test.js).
  // cur: series de hoy; prev: { sets } de la sesión anterior; sug: { show, r } | null; t: { n, reps }; show: lb → unidad.
  function nextSet(cur, prev, sug, t, show) {
    const sets = Array.isArray(cur) ? cur : [];
    const n = Math.max(t.n, sets.length);
    let i = -1;
    for (let k = 0; k < n; k++) if (!(sets[k] && sets[k].done)) { i = k; break; }
    if (i < 0) return { i: -1, n, w: null, r: null };
    const s = sets[i] || {};
    const lastDone = [...sets].reverse().find((z) => z && z.done && num(z.w) > 0);
    const ps = (prev && prev.sets) || [];
    const pw = ps[i] && num(ps[i].w) > 0 ? ps[i] : [...ps].reverse().find((z) => z && num(z.w) > 0);
    const w = num(s.w) > 0 ? show(s.w)
      : lastDone ? show(lastDone.w)
      : num(t.weightLb)>0 ? show(t.weightLb)
      : sug && num(sug.show) > 0 ? sug.show
      : pw ? show(pw.w) : null;
    const r = num(s.r) > 0 ? num(s.r)
      : lastDone && num(lastDone.r) > 0 ? num(lastDone.r)
      : sug && num(sug.r) > 0 ? sug.r
      : ps[i] && num(ps[i].r) > 0 ? num(ps[i].r) : t.reps;
    return { i, n, w: w == null ? null : r1(w), r };
  }
  // Valor sugerido para actividades sin carga (calentamiento en kcal, minutos o retos en repeticiones).
  const simpleDefault = (x, stored) => (num(stored) > 0 ? num(stored) : parseInt((/(\d+)/.exec(x.sets || "") || [])[1], 10) || 0);
  const simpleStep = (x) => (x.unit === "kcal" ? 10 : x.unit === "min" ? 1 : 5);
  const unitLabel = (x) => ({ kcal: "kcal", min: "min", reps: "reps" })[x.unit] || x.unit || "";

  let open = false, idx = 0, draft = null, rest = null, restTimer = null, wake = null, lastAction = null;
  let session=null, clockTimer=null, finished=null;
  const T = () => g.EvoTrain;
  const restSecs = () => { try { return Math.min(300, Math.max(15, Number(localStorage.getItem(REST_KEY)) || 90)); } catch { return 90; } };
  const setRestSecs = (v) => { try { localStorage.setItem(REST_KEY, String(v)); } catch {} };

  const list = () => T().list();
  const isDone = (x) => (T().isLoad(x.id) ? (() => { const s = T().sets(x.id); const t = T().target(x.id); return !!s && s.length >= t.n && s.every((z) => z.done); })() : T().done(x.id));
  const firstPending = (from = 0) => {
    const l = list();
    for (let k = 0; k < l.length; k++) { const j = (from + k) % l.length; if (!isDone(l[j])) return j; }
    return -1;
  };

  async function keepAwake() {
    try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener?.("release", () => (wake = null)); } } catch { wake = null; }
  }
  function releaseAwake() { try { wake && wake.release(); } catch {} wake = null; }

  function start() {
    if (!T()) return;
    const l = list();
    if (!l.length || open) return;
    if(!T().date()){g.EvoInteraction?.toast("Configura una fecha de registro antes de entrenar.");return;}
    if(g.FitStore?.isLocked())return;
    const p = firstPending(0);
    idx = p < 0 ? 0 : p;
    draft = null; lastAction = null; open = true;finished=null;
    session={id:"ws-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10),date:T().date(),routine:T().routineId(),cycle:T().cycleId(),name:T().dayName(),clock:g.EvoSession.clock(),before:g.EvoSession.snapshot(T()),prior:T().recordMap()};
    clockTimer=setInterval(updateClock,500);
    document.body.classList.add("train-open");
    keepAwake();
    paint();
  }
  function close() {
    open = false; stopRest();clearInterval(clockTimer);clockTimer=null;session=null;finished=null;
    document.getElementById("trainMode")?.remove();
    document.body.classList.remove("train-open");
    releaseAwake();
  }
  function sameSession(){return session&&session.date===T().date()&&session.routine===T().routineId()&&session.cycle===T().cycleId();}
  function updateClock(){const el=document.getElementById("trainElapsed");if(el&&session)el.textContent=g.EvoSession.duration(session.clock.read().elapsed);}
  function finish(){
    if(finished)return close();if(!sameSession()){g.EvoInteraction?.toast("La fecha o rutina cambió; vuelve a abrir el entrenamiento.");return close();}
    stopRest();session.clock.pause();const data={id:session.id,name:session.name,date:session.date,...g.EvoSession.summarize(session.before,g.EvoSession.snapshot(T()),session.clock.read(),session.prior,T().recordMap())};
    if(!data.exercises.length){if(confirm("No hay ejercicios nuevos registrados. ¿Salir sin guardar resumen?"))close();else{session.clock.resume();paint();}return;}
    if(!T().saveWorkout(data)){paint();return;}T().closeDay?.();finished=data;clearInterval(clockTimer);paint();
  }
  function requestFinish(){if(finished)return close();if(confirm("¿Terminar la sesión y ver el resumen?"))finish();}
  function go(j) { idx = Math.max(0, Math.min(list().length - 1, j)); draft = null; paint(); }

  function startRest(seconds=restSecs()) {
    stopRest();if(!seconds)return;
    session?.clock.rest();rest = { until: Date.now() + seconds * 1000, seconds };
    restTimer = setInterval(tick, 250);
    tick();
  }
  function stopRest(end=Date.now()) { if(rest)session?.clock.stopRest(Math.min(end,rest.until));clearInterval(restTimer); restTimer = null; rest = null; }
  function tick() {
    if (!rest) return;
    const left = Math.max(0, Math.ceil((rest.until - Date.now()) / 1000));
    const el = document.getElementById("trainRestLeft");
    if (el) el.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    if (!left) {
      stopRest();
      try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {}
      paint();
      g.EvoInteraction?.toast("Descanso terminado. ¡A la siguiente serie!");
    }
  }

  function paint() {
    if (!open) return;
    let el = document.getElementById("trainMode");
    if (!el) {
      el = document.createElement("div");
      el.id = "trainMode"; el.className = "train"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Modo entrenando");
      document.body.append(el);
    }
    if(finished){el.innerHTML=g.EvoSession.report(finished,T().unit())+'<button type="button" class="tr-big" data-tr-close>Volver a Entreno</button>';return;}
    if(!sameSession())return close();
    const l = list();
    if (!l.length) return close();
    if (idx >= l.length) idx = l.length - 1;
    const x = l[idx];
    const unit = T().unit();
    const doneCount = l.filter(isDone).length;
    const allDone = doneCount === l.length;
    const dots = l.map((e, j) => '<button type="button" class="tr-dot' + (j === idx ? " is-cur" : "") + (isDone(e) ? " is-done" : "") + '" data-tr-go="' + j + '" aria-label="' + esc(e.name) + (isDone(e) ? " (hecho)" : "") + '"></button>').join("");
    const kind = x.goal ? "RETO" : x.unit === "kcal" ? "CARDIO" : x.unit ? "ACTIVIDAD" : "EJERCICIO " + (idx + 1);
    let body = "";

    if(session.clock.paused()){
      body='<div class="tr-rest"><p>Sesión en pausa</p><button type="button" class="tr-big" data-tr-pause>Reanudar</button></div>';
    } else if (rest) {
      body = '<div class="tr-rest"><span class="tr-label">Descanso</span><b id="trainRestLeft" class="tr-clock">' + g.EvoSession.duration(Math.max(0,Math.ceil((rest.until-Date.now())/1000))).slice(2) + '</b>' +
        '<div class="tr-row"><button type="button" data-tr-rest="-15">−15 s</button><button type="button" data-tr-rest="15">+15 s</button></div>' +
        '<button type="button" class="tr-big" data-tr-skip>Saltar descanso</button>' +
        '<p class="tr-hint">Descanso de la serie: ' + rest.seconds + ' s · Predeterminado: ' + restSecs() + ' s · <button type="button" class="linkish" data-tr-restdef="-15">−</button> <button type="button" class="linkish" data-tr-restdef="15">+</button></p></div>';
    } else if (T().isLoad(x.id)) {
      const t = T().target(x.id), cur = T().sets(x.id), prev = T().prev(x.id), sug = T().suggest(x.id);
      const nx = nextSet(cur, prev, sug, t, T().show);
      const doneSets = (cur || []).filter((z) => z.done);
      const lastDoneIdx = (cur || []).map((z, k) => (z && z.done ? k : -1)).filter((k) => k >= 0).pop();
      const chips = Array.from({ length: Math.max(t.n, (cur || []).length) }, (_, k) => {
        const z = cur && cur[k];
        return '<span class="tr-set' + (z && z.done ? " is-done" : k === nx.i ? " is-cur" : "") + '">' + (z && z.done ? T().fmt(T().show(z.w)) + "×" + z.r : "S" + (k + 1)) + "</span>";
      }).join("");
      if (nx.i < 0) {
        body = '<div class="tr-sets">' + chips + '</div><p class="tr-done-msg">✓ Ejercicio completo</p>' +
          '<button type="button" class="tr-big" data-tr-next>Siguiente ejercicio ›</button>' +
          '<button type="button" class="linkish tr-undo" data-tr-undo="' + lastDoneIdx + '">Deshacer última serie</button>';
      } else {
        if (!draft || draft.id !== x.id || draft.i !== nx.i) draft = { id: x.id, i: nx.i, w: nx.w, r: nx.r };
        const wStep = unit === "kg" ? 2.5 : 5;
        const prevTxt = prev && prev.sets && prev.sets.some((z) => num(z.w) > 0)
          ? "Anterior: " + prev.sets.filter((z) => num(z.w) > 0).map((z) => T().fmt(T().show(z.w)) + "×" + z.r).join(" · ") : "Sin sesión anterior";
        body = '<div class="tr-sets">' + chips + '</div>' +
          '<p class="tr-label">Serie ' + (nx.i + 1) + " de " + nx.n + (sug && !doneSets.length ? ' · <span class="tr-sug is-' + sug.action + '">' + esc(sug.label) + "</span>" : "") + "</p>" +
          '<div class="tr-step"><button type="button" data-tr-w="-' + wStep + '" aria-label="Menos peso">−</button>' +
          '<label><input id="trW" type="number" inputmode="decimal" step="0.5" min="0" value="' + (draft.w ?? "") + '" placeholder="0" aria-label="Peso en ' + unit + '"><small>' + unit + "</small></label>" +
          '<button type="button" data-tr-w="' + wStep + '" aria-label="Más peso">+</button></div>' +
          '<div class="tr-step"><button type="button" data-tr-r="-1" aria-label="Menos repeticiones">−</button>' +
          '<label><input id="trR" type="number" inputmode="numeric" step="1" min="0" value="' + (draft.r ?? "") + '" aria-label="Repeticiones"><small>reps</small></label>' +
          '<button type="button" data-tr-r="1" aria-label="Más repeticiones">+</button></div>' +
          '<button type="button" class="tr-big" data-tr-set>✓ Serie hecha</button>' +
          '<p class="tr-hint">' + esc(prevTxt) + (t.weightLb? " · Objetivo: "+esc(T().fmt(T().show(t.weightLb)))+" "+esc(unit):"") + "</p>" +
          (doneSets.length ? '<button type="button" class="linkish tr-undo" data-tr-undo="' + lastDoneIdx + '">Deshacer última serie</button>' : "");
      }
    } else {
      const done = T().done(x.id);
      if (!draft || draft.id !== x.id) draft = { id: x.id, v: simpleDefault(x, T().value(x.id)) };
      const st = simpleStep(x);
      body = done
        ? '<p class="tr-done-msg">✓ Hecho · ' + esc(T().value(x.id)) + " " + unitLabel(x) + '</p><button type="button" class="tr-big" data-tr-next>Siguiente ›</button><button type="button" class="linkish tr-undo" data-tr-unsimple>Marcar como pendiente</button>'
        : '<p class="tr-label">' + esc(x.sets || "") + "</p>" +
          '<div class="tr-step"><button type="button" data-tr-v="-' + st + '" aria-label="Menos">−</button><label><input id="trV" type="number" inputmode="decimal" min="0" value="' + (draft.v || "") + '"><small>' + unitLabel(x) + '</small></label><button type="button" data-tr-v="' + st + '" aria-label="Más">+</button></div>' +
          '<button type="button" class="tr-big" data-tr-simple>✓ Hecho</button>';
    }

    el.innerHTML =
      '<div class="tr-head"><button type="button" class="tr-x" data-tr-close aria-label="Salir del modo entrenando">×</button><div><small>' + esc(T().dayName()) + "</small><b>" + doneCount + " / " + l.length + ' hechos</b></div><span id="trainElapsed" class="tr-session-clock">' + g.EvoSession.duration(session.clock.read().elapsed) + '</span></div>' +
      '<div class="tr-session-actions"><button type="button" data-tr-pause>' + (session.clock.paused()?"Reanudar":"Pausar") + '</button><button type="button" data-tr-finish>Finalizar sesión</button></div>' +
      '<div class="tr-dots">' + dots + "</div>" +
      (allDone && !rest ? '<div class="tr-finish">🎉 Sesión completa<br><small>Todo quedó guardado en Entreno.</small><button type="button" class="tr-big" data-tr-finish>Ver resumen</button></div>' : "") +
      '<section class="tr-card">' +
      (x.image ? '<img class="tr-img" src="' + esc(x.image) + '" alt="">' : "") +
      '<span class="tr-kind">' + kind + '</span><h2 class="tr-name">' + esc(x.name) + "</h2>" + body + "</section>" +
      '<nav class="tr-nav"><button type="button" data-tr-go="' + (idx - 1) + '"' + (idx ? "" : " disabled") + '>‹ Anterior</button><button type="button" data-tr-go="' + (idx + 1) + '"' + (idx < l.length - 1 ? "" : " disabled") + ">Siguiente ›</button></nav>";
    if (rest) tick();
  }

  const readDraft = () => {
    const w = document.getElementById("trW"), r = document.getElementById("trR"), v = document.getElementById("trV");
    if (draft && w) draft.w = w.value === "" ? null : num(w.value);
    if (draft && r) draft.r = r.value === "" ? null : num(r.value);
    if (draft && v) draft.v = v.value === "" ? 0 : num(v.value);
  };

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-train-start]")) return start();
    if (!open || !e.target.closest("#trainMode")) return;
    const b = e.target.closest("button");
    if (!b) return;
    const l = list(), x = l[idx];
    readDraft();
    if (b.hasAttribute("data-tr-close")) return requestFinish();
    if(b.hasAttribute("data-tr-finish"))return finish();
    if(b.hasAttribute("data-tr-pause")){if(session.clock.paused())session.clock.resume();else{stopRest();session.clock.pause();}return paint();}
    if(!sameSession()||session.clock.paused())return;
    if (b.dataset.trGo != null) return go(Number(b.dataset.trGo));
    if (b.dataset.trW) { draft.w = Math.max(0, r1(num(draft.w) + num(b.dataset.trW))); return paint(); }
    if (b.dataset.trR) { draft.r = Math.max(0, num(draft.r) + num(b.dataset.trR)); return paint(); }
    if (b.dataset.trV) { draft.v = Math.max(0, num(draft.v) + num(b.dataset.trV)); return paint(); }
    if (b.dataset.trRest) { if (rest) rest.until += num(b.dataset.trRest) * 1000; return tick(); }
    if (b.dataset.trRestdef) { setRestSecs(Math.min(300, Math.max(15, restSecs() + num(b.dataset.trRestdef)))); return paint(); }
    if (b.hasAttribute("data-tr-skip")) { stopRest(); return paint(); }
    if (b.hasAttribute("data-tr-set")) {
      if (!(num(draft.w) > 0)) { g.EvoInteraction?.toast("Pon el peso de la serie."); return; }
      if (!(num(draft.r) > 0)) { g.EvoInteraction?.toast("Pon las repeticiones."); return; }
      const i = draft.i;
      if (!T().markSet(x.id, i, draft.w, draft.r)) return;
      draft = null;
      try { navigator.vibrate && navigator.vibrate(30); } catch {}
      const nx = nextSet(T().sets(x.id), null, null, T().target(x.id), T().show);
      if (nx.i < 0) {
        const p = firstPending(idx + 1);
        g.EvoInteraction?.toast("✓ " + x.name + " completo");
        if (p >= 0) idx = p;
      }
      if (firstPending(0) >= 0) startRest(T().target(x.id).restSec??restSecs());
      return paint();
    }
    if (b.dataset.trUndo != null) { stopRest(); if(T().unmarkSet(x.id, num(b.dataset.trUndo)))draft = null; return paint(); }
    if (b.hasAttribute("data-tr-next")) { const p = firstPending(idx + 1); return go(p >= 0 ? p : Math.min(idx + 1, l.length - 1)); }
    if (b.hasAttribute("data-tr-simple")) {
      if (!(num(draft.v) > 0)) { g.EvoInteraction?.toast("Pon un valor."); return; }
      if (!T().markSimple(x.id, draft.v, true)) return;
      draft = null;
      const p = firstPending(idx + 1);
      if (p >= 0) idx = p;
      return paint();
    }
    if (b.hasAttribute("data-tr-unsimple")) { T().markSimple(x.id, 0, false); draft = null; return paint(); }
  });
  document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") requestFinish(); });
  document.addEventListener("visibilitychange", () => { if (open && !document.hidden) { keepAwake(); tick(); } });
  // Si los datos cambian por otra vía (sincronización, otra pestaña), se vuelve a pintar.
  g.addEventListener?.("evo:saved", () => { if (open && !rest) { readDraft(); paint(); } });

  g.EvoWorkoutMode = { start, close, _nextSet: nextSet };
})(typeof window !== "undefined" ? window : globalThis);
