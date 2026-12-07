// r127 · Pronóstico de llegada a la meta (solo lectura).
// Usa dos fuentes y las muestra por separado:
// 1) Tendencia del peso: regresión lineal de las pesadas de los últimos 28 días (mínimo 4 en ≥ 7 días).
// 2) Déficit real: media de los días cerrados con comidas y Whoop de los últimos 14 días (7.700 kcal ≈ 1 kg).
(function (g) {
  const DAY = 864e5, KCAL_KG = 7700;
  const t = (iso) => Date.parse(iso + "T12:00:00Z");
  const plus = (iso, n) => new Date(t(iso) + n * DAY).toISOString().slice(0, 10);

  function trend(weights, today, window = 28) {
    const from = plus(today, -window);
    const pts = (weights || []).filter((w) => w && w.value > 0 && w.date >= from && w.date <= today);
    if (pts.length < 4) return null;
    const x0 = t(pts[0].date);
    const xs = pts.map((p) => (t(p.date) - x0) / DAY), ys = pts.map((p) => Number(p.value));
    if (xs[xs.length - 1] - xs[0] < 7) return null;
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx; // kg/día
    const now = (t(today) - x0) / DAY;
    return { slope, current: my + slope * (now - mx), n: pts.length, last: pts[pts.length - 1] };
  }

  // weights: [{date, value}] · deficits: [{date, value}] (positivo = déficit) · target, end: meta y fin del programa.
  function compute({ weights, deficits, today, target, end }) {
    const tr = trend(weights, today);
    const out = { target, end, trend: tr, ratePerWeek: null, current: null, remaining: null, eta: null, reached: false };
    if (tr) {
      out.current = Math.round(tr.current * 10) / 10;
      out.ratePerWeek = Math.round(-tr.slope * 7 * 100) / 100;
      out.remaining = Math.round((tr.current - target) * 10) / 10;
      if (out.remaining <= 0) out.reached = true;
      else if (tr.slope < -0.005) out.eta = plus(today, Math.ceil(out.remaining / -tr.slope));
    }
    const rec = (deficits || []).filter((d) => d && Number.isFinite(d.value) && d.date >= plus(today, -14) && d.date <= today);
    out.deficit = rec.length >= 3 ? { avg: Math.round(rec.reduce((a, d) => a + d.value, 0) / rec.length), n: rec.length } : null;
    if (out.deficit) out.deficit.perWeek = Math.round((out.deficit.avg * 7 / KCAL_KG) * 100) / 100;
    const daysLeft = end ? Math.round((t(end) - t(today)) / DAY) + 1 : 0;
    out.daysLeft = daysLeft;
    if (daysLeft > 0 && out.remaining > 0) {
      out.neededPerWeek = Math.round((out.remaining / daysLeft) * 7 * 100) / 100;
      out.neededDeficit = Math.round((out.remaining * KCAL_KG) / daysLeft / 10) * 10;
      out.realistic = out.neededPerWeek <= 1.5;
    }
    return out;
  }

  g.FitForecast = { compute, trend, plus };
})(typeof window !== "undefined" ? window : globalThis);
