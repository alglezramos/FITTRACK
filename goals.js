// r123 · Metas del año: EVÓ como tracker de metas por área.
// Tipos: «books» (libros con título y páginas), «habit» (diario), «recurring» (cada N meses)
// y «milestones» (hitos con fecha límite). Todo vive en program.yearGoals (r131; program.goals son los objetivos del ciclo) y se sincroniza con la nube.
window.createFitGoals = function ({ getProgram, persist, show, escape, today }) {
  const YEAR = 2027, DUE = "2027-12-31";
  const AREAS = [
    ["lectura", "📚", "Lectura"],
    ["cuidado", "✨", "Cuidado personal"],
    ["educacion", "🎓", "Educación"],
    ["finanzas", "💰", "Finanzas"],
  ];
  const areaOf = (k) => AREAS.find((a) => a[0] === k) || ["otras", "🎯", "Otras metas"];
  const steps = (...names) => names.map((name, i) => ({ id: "s" + (i + 1), name }));
  const defaults = () => ({
    v: 1,
    year: YEAR,
    list: [
      { id: "libros", area: "lectura", type: "books", name: "Leer 12 libros", target: 12, books: [] },
      { id: "leer-20", area: "lectura", type: "habit", name: "Leer 20 min", icon: "📖", done: {} },
      { id: "facial", area: "cuidado", type: "habit", name: "Rutina facial (noche)", icon: "🌙", done: {} },
      { id: "dental", area: "cuidado", type: "recurring", name: "Limpieza dental", months: 6, dates: [] },
      { id: "medico", area: "cuidado", type: "recurring", name: "Chequeo médico anual", months: 12, dates: [] },
      { id: "pmp", area: "educacion", type: "milestones", name: "Certificación PMP", due: DUE, steps: steps("Matrícula (curso de 35 h)", "Solicitud a PMI aprobada", "Examen", "Certificación") },
      { id: "ascm-proc", area: "educacion", type: "milestones", name: "ASCM Supply Chain Procurement Certificate", due: DUE, steps: steps("Matrícula", "Examen", "Certificado") },
      { id: "ingles", area: "educacion", type: "milestones", name: "Certificación de inglés", due: DUE, steps: steps("Matrícula", "Examen", "Certificación") },
    ],
  });
  const G = () => {
    const p = getProgram();
    if (!p.yearGoals || !Array.isArray(p.yearGoals.list)) p.yearGoals = defaults();
    return p.yearGoals;
  };
  const byId = (id) => G().list.find((g) => g.id === id);
  const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmt = (n) => Number(n).toLocaleString("es-CR", { maximumFractionDigits: 1 });
  const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
  const bar = (a, b) => `<div class="goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${b}" aria-valuenow="${a}"><i style="width:${pct(a, b).toFixed(1)}%"></i></div>`;
  const D = (s) => new Date(s + "T12:00:00");
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = D(s); d.setMonth(d.getMonth() + n); return iso(d); };
  const nice = (s) => D(s).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" });
  const short = (s) => D(s).toLocaleDateString("es-CR", { day: "numeric", month: "short" });
  // Fracción del año transcurrida (0 antes del 1 de enero, 1 después del 31 de diciembre).
  const yearFrac = (t = today()) => {
    const y = G().year, a = D(`${y}-01-01`), b = D(`${y}-12-31`), x = D(t);
    return Math.max(0, Math.min(1, (x - a) / (b - a)));
  };
  const daysLeft = (s) => Math.round((D(s) - D(today())) / 86400000);
  const inYear = (s) => s && s.startsWith(String(G().year));

  // ---------- Cálculos por tipo ----------
  const streak = (g, t = today()) => {
    let n = 0, d = g.done[t] ? t : addDays(t, -1);
    while (g.done[d]) { n++; d = addDays(d, -1); }
    return n;
  };
  const habitStats = (g) => {
    const t = today(), y = G().year, start = `${y}-01-01`;
    const from = t < start ? start : start, to = t < start ? start : t > `${y}-12-31` ? `${y}-12-31` : t;
    const elapsed = t < start ? 0 : Math.round((D(to) - D(from)) / 86400000) + 1;
    const doneYear = Object.keys(g.done).filter((d) => g.done[d] && inYear(d)).length;
    const month = t.slice(0, 7), dim = Number(t.slice(8, 10));
    const doneMonth = Object.keys(g.done).filter((d) => g.done[d] && d.startsWith(month)).length;
    return { elapsed, doneYear, doneMonth, dim, streak: streak(g) };
  };
  const progressOf = (g) => {
    if (g.type === "books") return pct((g.books || []).filter((b) => b.end && inYear(b.end)).length, g.target) / 100;
    if (g.type === "milestones") return (g.steps || []).length ? g.steps.filter((s) => s.done).length / g.steps.length : 0;
    if (g.type === "recurring") {
      const need = Math.max(1, Math.round(12 / g.months));
      return Math.min(1, (g.dates || []).filter(inYear).length / need);
    }
    if (g.type === "habit") { const s = habitStats(g); return s.elapsed ? s.doneYear / s.elapsed : 0; }
    return 0;
  };

  // ---------- Hoy · Tu día ----------
  const todoItems = (dt) => {
    if (!dt) return [];
    const out = [];
    for (const g of G().list) {
      if (g.type === "habit") {
        const ok = !!g.done[dt];
        out.push({ ok, icon: g.icon || "🎯", name: escape(g.name), info: ok ? "Hecho · racha " + streak(g, dt) + " días" : areaOf(g.area)[2], act: `data-goal-habit="${escape(g.id)}" data-date="${dt}"`, btn: "Hecho", okBtn: "Deshacer" });
      }
      if (g.type === "recurring") {
        const last = (g.dates || []).slice().sort().at(-1), next = last ? addMonths(last, g.months) : null;
        if (next && next <= addDays(dt, 14)) out.push({ ok: false, icon: "📅", name: escape(g.name), info: next < dt ? "Vencida desde " + short(next) : "Toca el " + short(next), act: 'data-view-goals="1"', btn: "Ver" });
      }
    }
    return out;
  };

  // ---------- Pestaña Metas ----------
  // r152: el detalle de cada meta va plegado. Se recuerda cuáles están abiertas para que marcar algo no las cierre.
  const openGoals = new Set();
  document.addEventListener?.("toggle", (e) => {
    const id = e.target?.dataset?.goalOpen;
    if (id) openGoals[e.target.open ? "add" : "delete"](id);
  }, true);
  const delBtn = (g) => `<button type="button" class="quiet goal-del" data-goal-del="${escape(g.id)}" aria-label="Eliminar meta ${escape(g.name)}">Eliminar meta</button>`;
  const more = (g, title, status, body) => `<details class="goal-more" data-goal-open="${escape(g.id)}" ${openGoals.has(g.id) ? "open" : ""}><summary><b>${title}</b><small>${status}</small></summary><div class="goal-more-body">${body}${delBtn(g)}</div></details>`;
  const renderBooks = (g) => {
    const books = g.books || [], done = books.filter((b) => b.end && inYear(b.end)), reading = books.filter((b) => !b.end);
    const expected = g.target * yearFrac();
    const pace = yearFrac() === 0 ? "Empieza el 1 de enero" : done.length >= expected ? `Vas al día (esperado ${fmt(expected)})` : `Vas detrás: esperado ${fmt(expected)}`;
    const book = (b) => `<li class="goal-book"><div><b>${escape(b.title)}</b>${b.author ? ` <small class="subtle">· ${escape(b.author)}</small>` : ""}${b.pages ? bar(b.page || 0, b.pages) : ""}<small class="tiny subtle">${b.pages ? `p. ${fmt(b.page || 0)} de ${fmt(b.pages)} · ${Math.round(pct(b.page || 0, b.pages))} %` : "Sin número de páginas"}${b.start ? " · desde " + short(b.start) : ""}</small></div>
      <form class="goal-inline" data-goal-page="${escape(g.id)}" data-book="${escape(b.id)}"><label>Página <input name="page" type="number" min="0" max="${b.pages || 20000}" inputmode="numeric" value="${b.page || ""}"></label><button type="submit">Guardar</button><button type="button" class="primary" data-goal-finish="${escape(g.id)}" data-book="${escape(b.id)}">Terminé</button><button type="button" class="quiet" data-goal-book-del="${escape(g.id)}" data-book="${escape(b.id)}" aria-label="Quitar ${escape(b.title)}">✕</button></form></li>`;
    return `<div class="goal-head"><span>${escape(g.name)}</span><strong>${done.length} / ${g.target}</strong></div>${bar(done.length, g.target)}
      ${more(g, "Libros", reading.length ? `Leyendo: ${escape(reading[0].title)}${reading.length > 1 ? ` y ${reading.length - 1} más` : ""} · ${pace}` : pace, `${reading.length ? `<ul class="goal-books">${reading.map(book).join("")}</ul>` : '<p class="tiny subtle">No estás leyendo ningún libro. Agrega el que empieces.</p>'}
      <details class="goal-add"><summary>+ Agregar libro</summary><form data-goal-book-add="${escape(g.id)}" class="fields pf-grid"><label>Título <input name="title" maxlength="120" required></label><label>Autor <input name="author" maxlength="80"></label><label>Páginas <input name="pages" type="number" min="1" max="20000" inputmode="numeric"></label><button class="primary" type="submit">Agregar</button></form></details>
      ${done.length ? `<details><summary>Terminados en ${G().year} (${done.length})</summary><ul class="tiny">${done.map((b) => `<li>${escape(b.title)}${b.author ? " · " + escape(b.author) : ""} · ${short(b.end)} <button type="button" class="quiet" data-goal-unfinish="${escape(g.id)}" data-book="${escape(b.id)}">Reabrir</button></li>`).join("")}</ul></details>` : ""}`)}`;
  };
  const renderHabit = (g) => {
    const s = habitStats(g), t = today();
    const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    const dots = week.map((d) => `<button type="button" class="goal-dot ${g.done[d] ? "on" : ""}" data-goal-habit="${escape(g.id)}" data-date="${d}" aria-pressed="${!!g.done[d]}" aria-label="${escape(g.name)} ${nice(d)}">${D(d).toLocaleDateString("es-CR", { weekday: "narrow" })}</button>`).join("");
    return `<div class="goal-head"><span>${g.icon || ""} ${escape(g.name)}</span><strong>${s.doneMonth} / ${s.dim} este mes</strong></div>${bar(s.doneMonth, s.dim)}
      <div class="goal-dots">${dots}</div>${more(g, "Racha", `${s.streak} día${s.streak === 1 ? "" : "s"}`, `<p class="tiny subtle">${s.elapsed ? `${G().year}: ${s.doneYear} de ${s.elapsed} días (${Math.round(pct(s.doneYear, s.elapsed))} %). ` : ""}Toca un día para marcarlo.</p>`)}`;
  };
  const renderRecurring = (g) => {
    const dates = (g.dates || []).slice().sort(), last = dates.at(-1), next = last ? addMonths(last, g.months) : null;
    const need = Math.max(1, Math.round(12 / g.months)), have = dates.filter(inYear).length;
    const state = !next ? `<span class="goal-tag warn">Sin registro: agenda la primera</span>` : next < today() ? `<span class="goal-tag warn">Vencida desde ${short(next)}</span>` : `<span class="goal-tag ok">Próxima: ${nice(next)}</span>`;
    return `<div class="goal-head"><span>${escape(g.name)} <small class="subtle">· cada ${g.months} meses</small></span><strong>${have} / ${need} en ${G().year}</strong></div>${bar(have, need)}
      ${more(g, "Citas", state, `${last ? `<p class="tiny subtle">Última: ${nice(last)}</p>` : ""}
      <form class="goal-inline" data-goal-visit="${escape(g.id)}"><label>Fecha <input name="date" type="date" value="${today()}" required></label><button type="submit">Registrar cita</button></form>
      ${dates.length ? `<details><summary>Historial (${dates.length})</summary><ul class="tiny">${dates.slice().reverse().map((d) => `<li>${nice(d)} <button type="button" class="quiet" data-goal-visit-del="${escape(g.id)}" data-date="${d}">Quitar</button></li>`).join("")}</ul></details>` : ""}`)}`;
  };
  const renderMilestones = (g) => {
    const st = g.steps || [], n = st.filter((s) => s.done).length, left = g.due ? daysLeft(g.due) : null;
    const next = st.find((s) => !s.done);
    const status = !next ? "✓ Cumplida" : `Sigue: ${escape(next.name)}${left == null ? "" : left >= 0 ? ` · ${left} días` : ` · vencida hace ${-left} días`}`;
    return `<div class="goal-head"><span>${escape(g.name)}</span><strong>${n} / ${st.length}</strong></div>${bar(n, st.length)}
      ${more(g, "Hitos", status, `<ol class="goal-steps">${st.map((s) => `<li class="${s.done ? "is-done" : ""}"><button type="button" class="goal-check" data-goal-step="${escape(g.id)}" data-step="${escape(s.id)}" aria-pressed="${!!s.done}" aria-label="${s.done ? "Desmarcar" : "Marcar"} ${escape(s.name)}">${s.done ? "✓" : ""}</button><span>${escape(s.name)}${s.done ? ` <small class="subtle">· ${short(s.done)}</small>` : ""}</span></li>`).join("")}</ol>
      ${g.due ? `<p class="tiny subtle">Fecha límite: ${nice(g.due)}</p>` : ""}`)}`;
  };
  const renderGoal = (g) => {
    const body = g.type === "books" ? renderBooks(g) : g.type === "habit" ? renderHabit(g) : g.type === "recurring" ? renderRecurring(g) : renderMilestones(g);
    return `<div class="goal" id="goal-${escape(g.id)}">${body}</div>`;
  };
  const addForm = () => `<details class="goal-add pf-card"><summary>+ Nueva meta</summary><form id="goalAddForm" class="fields pf-grid">
      <label>Área <select name="area">${AREAS.map(([k, i, n]) => `<option value="${k}">${i} ${n}</option>`).join("")}</select></label>
      <label>Tipo <select name="type"><option value="milestones">Hitos (matrícula, examen…)</option><option value="habit">Hábito diario</option><option value="recurring">Cita cada N meses</option><option value="books">Libros</option></select></label>
      <label>Nombre <input name="name" maxlength="80" required placeholder="Ahorrar para el fondo de emergencia"></label>
      <label>Hitos (separados por coma) <input name="steps" maxlength="300" placeholder="Matrícula, Examen, Certificación"></label>
      <label>Cada cuántos meses <input name="months" type="number" min="1" max="60" value="6"></label>
      <label>Meta de libros <input name="target" type="number" min="1" max="365" value="12"></label>
      <label>Fecha límite <input name="due" type="date" value="${DUE}"></label>
      <button class="primary" type="submit">Crear meta</button></form><p class="tiny subtle">Solo se usan los campos del tipo elegido.</p></details>`;
  const render = () => {
    const g = G(), y = g.year, t = today();
    const all = g.list, overall = all.length ? all.reduce((n, x) => n + progressOf(x), 0) / all.length : 0;
    const head = `<article class="dash-top"><div class="eyebrow">METAS ${y}</div><h2>Tu año en metas</h2><p class="tiny subtle">${t < `${y}-01-01` ? `Arranca en ${daysLeft(`${y}-01-01`)} días; ya puedes ir marcando.` : t > `${y}-12-31` ? "Año cerrado." : `Día ${Math.round(yearFrac() * 364) + 1} de 365 · ${Math.round(yearFrac() * 100)} % del año`}</p>${bar(Math.round(overall * 100), 100)}<p class="tiny">Avance global: <b>${Math.round(overall * 100)} %</b> (promedio de ${all.length} metas)</p></article>`;
    const areas = [...AREAS.map((a) => a[0]), ...new Set(all.map((x) => x.area).filter((k) => !AREAS.some((a) => a[0] === k)))];
    const cards = areas.map((k) => {
      const list = all.filter((x) => x.area === k);
      if (!list.length) return "";
      const [, icon, name] = areaOf(k), p = list.reduce((n, x) => n + progressOf(x), 0) / list.length;
      return `<article class="dash-card goal-area"><div class="dash-head"><span>${icon} ${name}</span><strong>${Math.round(p * 100)} %</strong></div>${list.map(renderGoal).join("")}</article>`;
    }).join("");
    const fisico = `<article class="dash-card goal-area"><div class="dash-head"><span>🏋️ Físico y nutrición</span><strong>Programa</strong></div><p class="tiny subtle">Peso, entreno, retos y comidas siguen en sus pestañas.</p><div class="btn-row"><button type="button" data-home-go="progress">Ver progreso</button><button type="button" data-home-go="home">Ir a Hoy</button></div></article>`;
    return head + cards + fisico + addForm();
  };

  // ---------- Acciones ----------
  const save = () => { persist(); show(); };
  const click = (b) => {
    const d = b.dataset;
    if (d.viewGoals) { getProgram().view = "goals"; save(); return true; }
    if (d.goalHabit) {
      const g = byId(d.goalHabit), dt = d.date || today();
      if (!g || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) return true;
      if (g.done[dt]) delete g.done[dt]; else g.done[dt] = 1;
      save(); return true;
    }
    if (d.goalStep) {
      const s = (byId(d.goalStep)?.steps || []).find((x) => x.id === d.step);
      if (!s) return true;
      if (s.done) { if (!confirm(`¿Desmarcar «${s.name}»?`)) return true; delete s.done; } else s.done = today();
      save(); return true;
    }
    if (d.goalFinish || d.goalUnfinish) {
      const g = byId(d.goalFinish || d.goalUnfinish), bk = (g?.books || []).find((x) => x.id === d.book);
      if (!bk) return true;
      if (d.goalFinish) { bk.end = today(); if (bk.pages) bk.page = bk.pages; } else delete bk.end;
      save(); return true;
    }
    if (d.goalBookDel) {
      const g = byId(d.goalBookDel); if (!g) return true;
      const bk = g.books.find((x) => x.id === d.book);
      if (bk && confirm(`¿Quitar «${bk.title}»?`)) { g.books = g.books.filter((x) => x.id !== d.book); save(); }
      return true;
    }
    if (d.goalVisitDel) {
      const g = byId(d.goalVisitDel); if (!g) return true;
      g.dates = g.dates.filter((x) => x !== d.date); save(); return true;
    }
    if (d.goalDel) {
      const g = byId(d.goalDel);
      if (g && confirm(`¿Eliminar la meta «${g.name}» y su registro? Esto no se puede deshacer (salvo con una copia).`)) { G().list = G().list.filter((x) => x.id !== g.id); save(); }
      return true;
    }
    return false;
  };
  const submit = (f) => {
    const fd = new FormData(f), d = f.dataset;
    if (d.goalBookAdd) {
      const g = byId(d.goalBookAdd), title = String(fd.get("title") || "").trim();
      if (!g || !title) return true;
      const pages = Math.round(Number(fd.get("pages")) || 0);
      g.books = g.books || [];
      g.books.push({ id: stamp(), title: title.slice(0, 120), author: String(fd.get("author") || "").trim().slice(0, 80), pages: pages > 0 ? pages : null, page: 0, start: today() });
      save(); return true;
    }
    if (d.goalPage) {
      const bk = (byId(d.goalPage)?.books || []).find((x) => x.id === d.book), n = Math.round(Number(fd.get("page")));
      if (!bk || !(n >= 0)) return true;
      bk.page = bk.pages ? Math.min(n, bk.pages) : n;
      save(); return true;
    }
    if (d.goalVisit) {
      const g = byId(d.goalVisit), dt = String(fd.get("date") || "");
      if (!g || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) return true;
      g.dates = [...new Set([...(g.dates || []), dt])].sort();
      save(); return true;
    }
    if (f.id === "goalAddForm") {
      const name = String(fd.get("name") || "").trim().slice(0, 80), type = fd.get("type"), area = fd.get("area");
      if (!name || !AREAS.some((a) => a[0] === area)) return true;
      const g = { id: "m-" + stamp(), area, type, name };
      if (type === "habit") Object.assign(g, { icon: areaOf(area)[1], done: {} });
      else if (type === "recurring") Object.assign(g, { months: Math.max(1, Math.min(60, Math.round(Number(fd.get("months")) || 6))), dates: [] });
      else if (type === "books") Object.assign(g, { target: Math.max(1, Math.min(365, Math.round(Number(fd.get("target")) || 12))), books: [] });
      else {
        const list = String(fd.get("steps") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12);
        Object.assign(g, { type: "milestones", due: String(fd.get("due") || DUE), steps: steps(...(list.length ? list : ["Hecho"])) });
      }
      G().list.push(g);
      save(); return true;
    }
    return false;
  };
  return { render, todoItems, click, submit, ensure: G };
};
