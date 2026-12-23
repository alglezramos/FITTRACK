"use strict";
// Valores inventados: el repositorio es público, no poner aquí mediciones reales.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");
const app = () => load(["store.js", "macros.js", "core.js", "calendar.js", "cycles.js"], { storage: {} });
const row = (extra = {}) => ({ id: "ib1", day: "2026-01-05", values: { weight: 80, muscle: 35, fatPct: 20, leanLA: 3.5, fatPctT: 210 }, ...extra });
const base = (inbody) => ({ start: "2026-01-05", initialWeight: 80, weeks: {}, sessions: [], diary: {}, inbody });

test("r148: acepta una medición InBody y programas sin mediciones", () => {
  const { FitCore } = app();
  assert.equal(FitCore.validate(base([row()])).inbody.length, 1);
  assert.ok(FitCore.validate(base(undefined)));
});
test("r148: rechaza mediciones sin peso, fuera de rango, con campos ajenos o ids repetidos", () => {
  const { FitCore } = app();
  for (const bad of [
    [row({ values: { muscle: 35 } })],
    [row({ values: { weight: 900 } })],
    [row({ values: { weight: 80, otro: 1 } })],
    [row({ values: { weight: 80, constructor: 1 } })],
    [row({ day: "2026-02-31" })],
    [row(), row()],
    {},
  ]) assert.throws(() => FitCore.validate(base(bad)), /InBody/);
});
test("r148: cerrar un ciclo conserva las mediciones InBody", () => {
  const { FitCycles, FitCore } = app();
  const { program } = FitCycles.close(base([row()]), { weights: {}, completed: {} }, { start: "2026-03-10", initialWeight: 78, weeks: 8 });
  assert.equal(program.inbody.length, 1);
  assert.ok(FitCore.validate(program));
});
