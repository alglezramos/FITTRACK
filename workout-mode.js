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

  // ── r170 · Reloj EMOM: cada minuto toca una serie; lo que sobra del minuto es descanso ──
  const ORDER_KEY = "evo.emomOrden", LEAD = 10000, MIN = 60000;
  // Orden de los minutos. counts: series por ejercicio. «blocks»: todas seguidas; «circuit»: una de cada uno por vuelta. Pura.
  function emomSequence(counts, circuit) {
    const out = [];
    if (!circuit) counts.forEach((n, j) => { for (let k = 0; k < n; k++) out.push(j); });
    else for (let k = 0, top = Math.max(0, ...counts); k < top; k++) counts.forEach((n, j) => { if (k < n) out.push(j); });
    return out;
  }
  // Momento del reloj: antes de empezar, minuto en curso y segundos que le quedan. Pura.
  function emomAt(ms, total) {
    if (ms < 0) return { phase: "lead", m: -1, left: Math.ceil(-ms / 1000) };
    const m = Math.floor(ms / MIN);
    return m >= total ? { phase: "end", m: total, left: 0 } : { phase: "work", m, left: 60 - Math.floor((ms % MIN) / 1000) };
  }
  let emom = null, emomTimer = null, audio = null;
  const goalDone = (x) => (T().done(x.id) ? num(T().value(x.id)) : 0);
  const rounds = (x) => (T().isLoad(x.id) ? T().target(x.id).n : x.goal && x.n && x.reps ? x.n : 0);
  const repsOf = (x) => (T().isLoad(x.id) ? T().target(x.id).reps : x.reps);
  const leftRounds = (x) => (T().isLoad(x.id) ? Math.max(0, rounds(x) - (T().sets(x.id) || []).filter((z) => z && z.done).length) : rounds(x) ? Math.max(0, Math.ceil((x.n * x.reps - goalDone(x)) / x.reps)) : 0);
  function emomSetup() {
    const l = list(), pend = l.map(leftRounds), resumed = pend.some((n, j) => n < rounds(l[j])) && pend.some((n) => n);
    let circuit = false;
    try { circuit = localStorage.getItem(ORDER_KEY) === "circuit"; } catch {}
    const w = {};
    for (const x of l) if (T().isLoad(x.id)) w[x.id] = nextSet([...(T().sets(x.id) || []), { done: false }].filter((z) => z), T().prev(x.id), T().suggest(x.id), { ...T().target(x.id), n: 1 }, T().show).w;
    return { counts: pend.some((n) => n) ? pend : l.map(rounds), circuit, w, resumed, seq: null, hits: {} };
  }
  function beep(freq, ms) {
    try {
      const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
      o.frequency.value = freq; v.gain.setValueAtTime(0.35, t); v.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
      o.connect(v); v.connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
    } catch {}
  }
  function emomBegin() {
    const l = list(), miss = l.find((x, j) => emom.counts[j] && T().isLoad(x.id) && !(num(emom.w[x.id]) > 0));
    if (miss) { g.EvoInteraction?.toast("Pon el peso de " + miss.name + "."); return; }
    try { localStorage.setItem(ORDER_KEY, emom.circuit ? "circuit" : "blocks"); } catch {}
    try { audio = new (g.AudioContext || g.webkitAudioContext)(); audio.resume?.(); } catch { audio = null; }
    emom.seq = emomSequence(emom.counts, emom.circuit);
    emom.t0 = Date.now() + LEAD; emom.paused = 0; emom.pausedAt = null; emom.last = ""; emom.beeped = "";
    session.clock = g.EvoSession.clock(emom.t0);
    beep(660, 120);
    emomTimer = setInterval(emomTick, 200);
    paint();
  }
  const clockText = (n) => (n >= 60 ? "1:00" : "0:" + String(n).padStart(2, "0"));
  const emomNow = () => emomAt((emom.pausedAt ?? Date.now()) - emom.t0 - emom.paused, emom.seq.length);
  function emomTick() {
    if (!open || !emom || !emom.seq || emom.pausedAt || finished) return;
    const s = emomNow(), key = s.phase + s.m;
    if (key !== emom.last) {
      emom.last = key;
      if (s.phase !== "lead") { session.clock.stopRest(); beep(s.phase === "end" ? 1320 : 990, 500); try { navigator.vibrate && navigator.vibrate(s.phase === "end" ? [300, 120, 300] : 250); } catch {} }
      if (s.phase === "end") { session.clock.pause(); clearInterval(emomTimer); emomTimer = null; }
      return paint();
    }
    const el = document.getElementById("emomLeft");
    if (el) el.textContent = s.phase === "lead" ? s.left : clockText(s.left);
    if (s.left <= 3 && emom.beeped !== key + s.left) { emom.beeped = key + s.left; beep(660, 120); }
  }
  // Registra la serie de un minuto: con carga, la siguiente serie pendiente; en un reto, suma las repeticiones de la ronda.
  function emomMark(m) {
    if (emom.hits[m]) return true;
    const x = list()[emom.seq[m]];
    if (T().isLoad(x.id)) {
      const sets = T().sets(x.id) || [], free = sets.findIndex((z) => !(z && z.done)), i = free < 0 ? sets.length : free;
      if (!T().markSet(x.id, i, emom.w[x.id], repsOf(x))) return false;
      emom.hits[m] = { id: x.id, i };
    } else {
      const prev = goalDone(x);
      if (!T().markSimple(x.id, prev + x.reps, true)) return false;
      emom.hits[m] = { id: x.id, prev };
    }
    return true;
  }
  function emomUndo(m) {
    const h = emom.hits[m];
    if (!h) return;
    if (h.i != null ? T().unmarkSet(h.id, h.i) : h.prev ? T().markSimple(h.id, h.prev, true) : T().markSimple(h.id, 0, false)) delete emom.hits[m];
  }
  function emomPause(on) {
    if (!emom?.seq) return;
    if (on) emom.pausedAt = Date.now();
    else if (emom.pausedAt) { emom.paused += Date.now() - emom.pausedAt; emom.pausedAt = null; }
  }
  function emomHtml() {
    const l = list(), unit = T().unit(), head = (t) => '<div class="tr-head"><button type="button" class="tr-x" data-tr-close aria-label="Salir del EMOM">×</button><div><small>EMOM</small><b>' + esc(t) + "</b></div><span></span></div>";
    if (!emom.seq) {
      const total = emom.counts.reduce((a, b) => a + b, 0);
      return head(T().dayName()) + '<section class="tr-card"><h2 class="tr-name">' + total + (total === 1 ? " minuto" : " minutos") + "</h2><p class=\"tr-label\">" + (emom.resumed ? "Continúas donde lo dejaste. " : "") + 'Cada minuto suena un aviso: haz la serie y descansa lo que sobre.</p>' +
        '<div class="tr-row emom-order"><button type="button" data-emom-order="blocks" aria-pressed="' + !emom.circuit + '">Por ejercicio<small>todas sus series seguidas</small></button><button type="button" data-emom-order="circuit" aria-pressed="' + emom.circuit + '">Circuito<small>cambia cada minuto</small></button></div>' +
        '<ul class="emom-list">' + l.map((x, j) => emom.counts[j] ? "<li><div><b>" + esc(x.name) + "</b><small>" + emom.counts[j] + " min · " + repsOf(x) + " reps por minuto</small></div>" + (T().isLoad(x.id) ? '<label><input type="number" inputmode="decimal" min="0" step="0.5" data-emom-w="' + esc(x.id) + '" value="' + (emom.w[x.id] ?? "") + '" placeholder="0" aria-label="Peso de ' + esc(x.name) + '"><small>' + unit + "</small></label>" : "<span>Reto</span>") + "</li>" : "").join("") + "</ul>" +
        '<button type="button" class="tr-big" data-emom-start>▶ Empezar</button><button type="button" class="linkish tr-undo" data-emom-off>Entrenar sin reloj</button></section>';
    }
    const s = emomNow(), n = emom.seq.length, hitN = Object.keys(emom.hits).length;
    if (s.phase === "end") {
      const miss = n - hitN;
      return head("Terminado") + '<div class="tr-finish">🎉 ' + n + " minutos<br><small>Marcaste " + hitN + " de " + n + " series.</small>" +
        (miss ? '<button type="button" class="tr-big" data-emom-all>Sí hice las ' + miss + ' que faltan</button><button type="button" class="linkish" data-tr-finish>Guardar solo las marcadas</button>' : '<button type="button" class="tr-big" data-tr-finish>Ver resumen</button>') + "</div>";
    }
    const m = Math.max(0, s.m), x = l[emom.seq[m]], nx = l[emom.seq[m + 1]], hit = emom.hits[s.m], paused = !!emom.pausedAt;
    const what = (e) => repsOf(e) + " reps" + (T().isLoad(e.id) ? " · " + T().fmt(emom.w[e.id]) + " " + unit : "");
    return head(s.phase === "lead" ? "Prepárate" : "Minuto " + (m + 1) + " de " + n) +
      '<div class="tr-session-actions"><button type="button" data-tr-pause>' + (paused ? "Reanudar" : "Pausar") + '</button><button type="button" data-tr-finish>Finalizar sesión</button></div>' +
      '<div class="emom-bar" role="progressbar" aria-label="Avance del EMOM" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + m + '"><i style="width:' + ((m / n) * 100).toFixed(1) + '%"></i></div>' +
      '<section class="tr-card emom-card' + (hit ? " is-hit" : "") + '"><b id="emomLeft" class="tr-clock">' + (s.phase === "lead" ? s.left : clockText(s.left)) + "</b>" +
      '<span class="tr-kind">' + (s.phase === "lead" ? "EMPIEZAS CON" : paused ? "EN PAUSA" : hit ? "DESCANSA" : "AHORA") + '</span><h2 class="tr-name">' + esc(x.name) + '</h2><p class="emom-what">' + what(x) + "</p>" +
      (s.phase === "lead" || paused ? "" : hit ? '<button type="button" class="linkish tr-undo" data-emom-undo>Deshacer</button>' : '<button type="button" class="tr-big" data-emom-hit>✓ Hecha</button>') +
      '<p class="tr-hint">' + (nx ? "Sigue: " + (nx === x ? "otra serie igual" : esc(nx.name) + " · " + what(nx)) : "Último minuto") + "</p></section>";
  }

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
    emom=T().emom?.()?emomSetup():null;
    document.body.classList.add("train-open");
    keepAwake();
    paint();
  }
  function close() {
    open = false; stopRest();clearInterval(emomTimer);emomTimer=null;emom=null;try{audio?.close();}catch{}audio=null;clearInterval(clockTimer);clockTimer=null;session=null;finished=null;
    document.getElementById("trainMode")?.remove();
    document.body.classList.remove("train-open");
    releaseAwake();
  }
  function sameSession(){return session&&session.date===T().date()&&session.routine===T().routineId()&&session.cycle===T().cycleId();}
  function updateClock(){const el=document.getElementById("trainElapsed");if(el&&session)el.textContent=g.EvoSession.duration(session.clock.read().elapsed);}
  function finish(){
    if(finished)return close();if(!sameSession()){g.EvoInteraction?.toast("La fecha o rutina cambió; vuelve a abrir el entrenamiento.");return close();}
    stopRest();session.clock.pause();emomPause(true);const data={id:session.id,name:session.name,date:session.date,...g.EvoSession.summarize(session.before,g.EvoSession.snapshot(T()),session.clock.read(),session.prior,T().recordMap())};
    if(!data.exercises.length){if(confirm("No hay ejercicios nuevos registrados. ¿Salir sin guardar resumen?"))close();else{emomPause(false);if(!emom?.seq||emomNow().phase!=="end")session.clock.resume();paint();}return;}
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
    if(emom){const y=el.scrollTop;el.innerHTML=emomHtml();el.scrollTop=y;return;}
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
    if (b.hasAttribute("data-tr-close")) return emom && !emom.seq ? close() : requestFinish();
    if (emom && !finished) {
      if (b.dataset.emomOrder) { emom.circuit = b.dataset.emomOrder === "circuit"; return paint(); }
      if (b.hasAttribute("data-emom-start")) return emomBegin();
      if (b.hasAttribute("data-emom-off")) { emom = null; return paint(); }
      if (b.hasAttribute("data-emom-hit")) { const s = emomNow(); if (s.phase === "work" && !emom.pausedAt && emomMark(s.m)) session.clock.rest(); return paint(); }
      if (b.hasAttribute("data-emom-undo")) { emomUndo(emomNow().m); session.clock.stopRest(); return paint(); }
      if (b.hasAttribute("data-emom-all")) { for (let m = 0; m < emom.seq.length; m++) if (!emomMark(m)) return paint(); return finish(); }
      if (b.hasAttribute("data-tr-pause")) { const on = !emom.pausedAt; emomPause(on); if (on) session.clock.pause(); else session.clock.resume(); return paint(); }
    }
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
  document.addEventListener("input", (e) => { const id = e.target.dataset?.emomW; if (emom && id) emom.w[id] = e.target.value === "" ? null : num(e.target.value); });
  document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") emom && !emom.seq ? close() : requestFinish(); });
  document.addEventListener("visibilitychange", () => { if (open && !document.hidden) { keepAwake(); tick(); emomTick(); } });
  // Si los datos cambian por otra vía (sincronización, otra pestaña), se vuelve a pintar.
  g.addEventListener?.("evo:saved", () => { if (open && !rest) { readDraft(); paint(); } });

  g.EvoWorkoutMode = { start, close, _nextSet: nextSet, _emomSequence: emomSequence, _emomAt: emomAt };
})(typeof window !== "undefined" ? window : globalThis);
