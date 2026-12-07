"use strict";
// r127: comidas en un toque y pronóstico de meta.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");
const { FitQuickMeals: Q, FitForecast: F } = load(["quick-meals.js", "forecast.js"]);
const J = (v) => JSON.parse(JSON.stringify(v));
const meal = (name, kind, kcal, id = name + kind) => ({ id, name, kind, kcal, slot: kind });

test("ayer: agrupa por tiempo de comida en el orden de la app", () => {
  const diary = { "2026-12-05": { meals: [meal("Pinto", "Desayuno", 450), meal("Casado", "Almuerzo", 800), meal("Café", "Desayuno", 60)] } };
  const y = J(Q.yesterday(diary, "2026-12-06", ["Desayuno", "Almuerzo", "Cena"]));
  assert.equal(y.date, "2026-12-05");
  assert.deepEqual(y.groups.map((g) => [g.kind, g.meals.length, g.kcal]), [["Desayuno", 2, 510], ["Almuerzo", 1, 800]]);
  assert.equal(y.kcal, 1310);
});

test("ayer vacío: sin grupos", () => {
  assert.equal(Q.yesterday({}, "2026-12-06", ["Desayuno"]).groups.length, 0);
});

test("frecuentes: cuenta por nombre (sin mayúsculas), usa la versión más reciente y el tiempo habitual", () => {
  const diary = {
    "2026-12-01": { meals: [meal("Gallo pinto", "Desayuno", 400)] },
    "2026-12-02": { meals: [meal("gallo  PINTO", "Desayuno", 420), meal("Batido", "Merienda 1", 250)] },
    "2026-12-04": { meals: [meal("Gallo pinto", "Cena", 430), meal("Batido", "Merienda 1", 260)] },
    "2026-12-05": { meals: [meal("Pizza", "Cena", 900)] },
    "2026-10-01": { meals: [meal("Pizza", "Cena", 900), meal("Pizza", "Cena", 900)] },
  };
  const f = J(Q.frequent(diary, "2026-12-06"));
  assert.deepEqual(f.map((e) => [e.key, e.count, e.kind, e.meal.kcal]), [["gallo pinto", 3, "Desayuno", 430], ["batido", 2, "Merienda 1", 260]]);
});

test("copia: id nuevo, sin slot y con el tiempo pedido; no toca el original", () => {
  const m = meal("Pinto", "Desayuno", 450, "a");
  const c = J(Q.copyMeal(m, "b", "Cena"));
  assert.equal(c.id, "b"); assert.equal(c.kind, "Cena"); assert.equal(c.slot, undefined);
  assert.equal(m.id, "a"); assert.equal(m.slot, "Desayuno");
});

const series = (start, values) => values.map((v, i) => ({ date: F.plus(start, i * 2), value: v }));

test("pronóstico: bajando ~0,5 kg/semana estima fecha y ritmo", () => {
  const w = series("2026-11-10", [82, 81.86, 81.71, 81.57, 81.43, 81.29, 81.14, 81, 80.86, 80.71, 80.57, 80.43, 80.29]);
  const f = J(F.compute({ weights: w, deficits: [], today: "2026-12-06", target: 77, end: "2026-12-13" }));
  assert.ok(Math.abs(f.ratePerWeek - 0.5) < 0.02, f.ratePerWeek);
  assert.ok(f.eta > "2027-01-01" && f.eta < "2027-02-28", f.eta);
  assert.equal(f.realistic, false); // 3+ kg en una semana no es realista
  assert.equal(f.daysLeft, 8);
});

test("pronóstico: pocas pesadas = sin tendencia", () => {
  const f = F.compute({ weights: series("2026-12-01", [80, 79.8]), deficits: [], today: "2026-12-06", target: 77, end: "2027-01-31" });
  assert.equal(f.trend, null); assert.equal(f.eta, null);
});

test("pronóstico: peso subiendo = sin fecha; meta alcanzada se marca", () => {
  const up = F.compute({ weights: series("2026-11-20", [80, 80.2, 80.4, 80.6, 80.8]), deficits: [], today: "2026-12-06", target: 77, end: "2027-01-31" });
  assert.equal(up.eta, null); assert.ok(up.ratePerWeek < 0);
  const done = F.compute({ weights: series("2026-11-20", [77.5, 77.2, 76.9, 76.6, 76.3]), deficits: [], today: "2026-12-06", target: 77, end: "2027-01-31" });
  assert.equal(done.reached, true);
});

test("pronóstico: déficit real promedio de los últimos 14 días (mínimo 3)", () => {
  const d = [{ date: "2026-12-01", value: 600 }, { date: "2026-12-02", value: 800 }, { date: "2026-12-03", value: 700 }, { date: "2026-11-01", value: 5000 }];
  const f = J(F.compute({ weights: [], deficits: d, today: "2026-12-06", target: 77, end: "2027-01-31" }));
  assert.deepEqual(f.deficit, { avg: 700, n: 3, perWeek: 0.64 });
});
