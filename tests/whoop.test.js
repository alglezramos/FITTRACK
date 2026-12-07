"use strict";
// Whoop automático: cómo se vuelcan los días en el diario.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");

const { EvoWhoop } = load(["whoop.js"]);
const apply = EvoWhoop._applyDays;
const J = (v) => JSON.parse(JSON.stringify(v));
const day = (date, kcal, extra = {}) => ({ date, kcal, strain: 12.3, final: true, recovery: 64, sleepH: 7.2, ...extra });

test("crea el día y carga las kcal con su detalle", () => {
  const p = {};
  assert.equal(apply(p, [day("2026-12-05", 2850)]), 1);
  const d = J(p.diary["2026-12-05"]);
  assert.equal(d.whoop, 2850);
  assert.equal(d.whoopSrc, "api");
  assert.deepEqual(d.whoopInfo, { strain: 12.3, final: true, recovery: 64, sleepH: 7.2 });
  assert.deepEqual(d.meals, []);
});

test("actualiza un día en curso y no cuenta cambios si nada cambió", () => {
  const p = {};
  apply(p, [day("2026-12-06", 1200, { final: false })]);
  assert.equal(apply(p, [day("2026-12-06", 1900, { final: false })]), 1);
  assert.equal(p.diary["2026-12-06"].whoop, 1900);
  assert.equal(apply(p, [day("2026-12-06", 1900, { final: false })]), 0);
});

test("r130: el Whoop manda aunque el día esté cerrado con un valor viejo", () => {
  const p = { diary: { "2026-12-04": { meals: [{ id: "m" }], whoop: 3000, steps: "", extras: "", closed: true } } };
  apply(p, [day("2026-12-04", 2500)]);
  assert.equal(p.diary["2026-12-04"].whoop, 2500);
  assert.equal(p.diary["2026-12-04"].closed, true); // no reabre el día
  assert.equal(p.diary["2026-12-04"].whoopInfo.strain, 12.3);
});

test("sí actualiza un día cerrado si el valor venía del Whoop automático", () => {
  const p = { diary: { "2026-12-04": { meals: [], whoop: 2400, whoopSrc: "api", closed: true } } };
  apply(p, [day("2026-12-04", 2500)]);
  assert.equal(p.diary["2026-12-04"].whoop, 2500);
});

test("ignora días sin gasto o con fecha inválida", () => {
  const p = {};
  assert.equal(apply(p, [day("2026-12-03", 0), day("ayer", 2000)]), 0);
  assert.deepEqual(J(p.diary), {});
});

test("r128/r130: carga los pasos del Whoop, también en días cerrados", () => {
  const p = { diary: { "2026-12-04": { meals: [], whoop: "", steps: 9000, extras: "", closed: true } } };
  apply(p, [day("2026-12-05", 2500, { steps: 11234 }), day("2026-12-04", 2400, { steps: 7000 })]);
  assert.equal(p.diary["2026-12-05"].steps, 11234);
  assert.equal(p.diary["2026-12-05"].stepsSrc, "api");
  assert.equal(p.diary["2026-12-04"].steps, 7000);
  apply(p, [day("2026-12-05", 2500, { steps: 12000 })]);
  assert.equal(p.diary["2026-12-05"].steps, 12000);
});

test("r130: reaplicar la última lectura corrige valores viejos traídos por otro dispositivo", () => {
  const p = {};
  apply(p, [day("2026-12-05", 3231, { steps: 10176 })]);
  // otro dispositivo sube su versión vieja del día (sin marca de origen)
  p.diary["2026-12-05"] = { meals: [], whoop: 880, steps: 2999, extras: "", closed: false };
  assert.equal(apply(p, [day("2026-12-05", 3231, { steps: 10176 })]), 1);
  assert.equal(p.diary["2026-12-05"].whoop, 3231);
  assert.equal(p.diary["2026-12-05"].steps, 10176);
});
