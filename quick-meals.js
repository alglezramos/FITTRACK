// r127 · Comidas en un toque: cálculos de solo lectura sobre el diario (no guarda nada).
// - yesterday(diary, date): comidas del día anterior agrupadas por tiempo de comida.
// - frequent(diary, date, opts): tus comidas más repetidas en los últimos N días, con su tiempo de comida habitual.
(function (g) {
  const plus = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const keyOf = (m) => String((m && m.name) || "").trim().toLowerCase().replace(/\s+/g, " ");
  const okMeal = (m) => m && keyOf(m) && Number.isFinite(Number(m.kcal)) && Number(m.kcal) >= 0;

  function yesterday(diary, date, kinds) {
    const dt = plus(date, -1), d = (diary || {})[dt];
    const meals = ((d && d.meals) || []).filter(okMeal);
    const order = [...(kinds || []), ...new Set(meals.map((m) => m.kind).filter((k) => !(kinds || []).includes(k)))];
    const groups = order
      .map((kind) => {
        const list = meals.filter((m) => (m.kind || "") === kind);
        return list.length ? { kind, meals: list, kcal: list.reduce((n, m) => n + Number(m.kcal), 0) } : null;
      })
      .filter(Boolean);
    return { date: dt, groups, kcal: groups.reduce((n, x) => n + x.kcal, 0) };
  }

  function frequent(diary, date, { days = 30, limit = 5, min = 2 } = {}) {
    const from = plus(date, -days);
    const by = new Map();
    for (const [dt, d] of Object.entries(diary || {})) {
      if (dt < from || dt > date) continue;
      for (const m of (d && d.meals) || []) {
        if (!okMeal(m)) continue;
        const k = keyOf(m);
        const e = by.get(k) || { key: k, count: 0, last: "", meal: null, kinds: {} };
        e.count++;
        e.kinds[m.kind] = (e.kinds[m.kind] || 0) + 1;
        if (dt >= e.last) { e.last = dt; e.meal = m; }
        by.set(k, e);
      }
    }
    return [...by.values()]
      .filter((e) => e.count >= min)
      .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : -1))
      .slice(0, limit)
      .map((e) => ({
        key: e.key,
        count: e.count,
        meal: e.meal,
        kind: Object.entries(e.kinds).sort((a, b) => b[1] - a[1])[0][0],
      }));
  }

  // Copia limpia de una comida para registrarla otra vez (nuevo id, sin vínculo al plan).
  function copyMeal(m, id, kind) {
    const c = JSON.parse(JSON.stringify(m));
    delete c.slot;
    c.id = id;
    if (kind) c.kind = kind;
    return c;
  }

  g.FitQuickMeals = { yesterday, frequent, copyMeal };
})(typeof window !== "undefined" ? window : globalThis);
