"use strict";
// Modo entrenando: valores por defecto de la próxima serie.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");

const { EvoWorkoutMode } = load(["workout-mode.js"]);
const next = EvoWorkoutMode._nextSet;
const id = (lb) => lb;
const t = { n: 3, reps: 10 };
const J = (v) => JSON.parse(JSON.stringify(v));

test("sin nada: primera serie con las reps meta y sin peso", () => {
  assert.deepEqual(J(next(null, null, null, t, id)), { i: 0, n: 3, w: null, r: 10 });
});

test("usa la sugerencia de carga si no hay series hoy", () => {
  const r = next(null, { sets: [{ w: 100, r: 10, done: true }] }, { show: 105, r: 10 }, t, id);
  assert.equal(r.w, 105);
  assert.equal(r.r, 10);
});

test("sin sugerencia, toma la misma serie de la sesión anterior", () => {
  const r = next([], { sets: [{ w: 100, r: 10 }, { w: 110, r: 8 }] }, null, t, id);
  assert.equal(r.w, 100);
  const r2 = next([{ w: 100, r: 10, done: true }], null, null, t, id);
  assert.equal(r2.i, 1);
  assert.equal(r2.w, 100); // repite lo de la serie anterior de hoy
});

test("respeta lo que ya está escrito en la serie de hoy", () => {
  const r = next([{ w: 100, r: 10, done: true }, { w: 120, r: 6, done: false }], null, { show: 105, r: 10 }, t, id);
  assert.deepEqual(J(r), { i: 1, n: 3, w: 120, r: 6 });
});

test("todas hechas: i = -1", () => {
  const done = [1, 2, 3].map(() => ({ w: 50, r: 10, done: true }));
  assert.equal(next(done, null, null, t, id).i, -1);
});

test("convierte de lb a la unidad elegida", () => {
  const toKg = (lb) => lb / 2.20462;
  const r = next(null, { sets: [{ w: 220.462, r: 10 }] }, null, t, toKg);
  assert.equal(r.w, 100);
});
