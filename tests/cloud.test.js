"use strict";
// Sincronización con la nube (cloud.js) contra una nube falsa en memoria.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");

const KEY = "fittrack.data.v2";
const NUBE = "fittrack.data.v2.nube";
const J = (v) => JSON.parse(JSON.stringify(v));
const later = (ms) => new Date(Date.now() + ms).toISOString();

// Nube falsa: una fila por usuario con cloud_rev (PATCH solo si coincide, como en Supabase).
function fakeCloud(row = null) {
  const db = { row, calls: [] };
  db.fetch = async (url, opt = {}) => {
    const method = opt.method || "GET";
    db.calls.push(method);
    const ok = (body) => ({ ok: true, status: 200, json: async () => body });
    if (method === "GET") return ok(db.row ? [J(db.row)] : []);
    const body = JSON.parse(opt.body);
    if (method === "POST") {
      db.row = { ...body, cloud_rev: 1, updated_at: new Date().toISOString() };
      return ok([J(db.row)]);
    }
    if (method === "PATCH") {
      const rev = Number(/cloud_rev=eq\.(\d+)/.exec(url)[1]);
      if (!db.row || db.row.cloud_rev !== rev) return ok([]);
      db.row = { ...db.row, ...body, cloud_rev: rev + 1, updated_at: new Date().toISOString() };
      return ok([J(db.row)]);
    }
    throw Error("método no esperado " + method);
  };
  return db;
}

const session = { access_token: "t", refresh_token: "r", expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u1", email: "a@b.c" } };

function device({ program, strength = {}, nube, cloud }) {
  const storage = {
    [KEY]: JSON.stringify({ program, strength, rev: 1 }),
    [NUBE]: JSON.stringify({ session, ...nube }),
  };
  const ctx = load(["store.js"], { storage });
  ctx._fetch = cloud.fetch;
  const fs = require("fs"), path = require("path"), vm = require("vm");
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "cloud.js"), "utf8"), ctx, { filename: "cloud.js" });
  return ctx;
}
const settle = () => new Promise((r) => setImmediate(r));
const sync = async (ctx) => { await settle(); await ctx.FitCloud.sync(); await settle(); };
const nubeState = (ctx) => JSON.parse(ctx.localStorage.getItem(NUBE));

test("merge de la nube: si chocan, gana el lado más reciente", () => {
  const cloud = fakeCloud();
  const ctx = device({ program: { diary: {} }, nube: {}, cloud });
  const m = ctx.FitCloud._merge;
  const base = { program: { diary: { d1: { kcal: 100 } } }, strength: { w: { a: 1 } } };
  const ours = { program: { diary: { d1: { kcal: 200 }, d2: { kcal: 5 } } }, strength: { w: { a: 1 } } };
  const theirs = { program: { diary: { d1: { kcal: 300 } } }, strength: { w: { a: 2 } } };
  assert.deepEqual(J(m(base, ours, theirs, true)), { program: { diary: { d1: { kcal: 200 }, d2: { kcal: 5 } } }, strength: { w: { a: 2 } } });
  assert.deepEqual(J(m(base, ours, theirs, false)), { program: { diary: { d1: { kcal: 300 }, d2: { kcal: 5 } } }, strength: { w: { a: 2 } } });
});

test("merge de la nube: listas con id se combinan sin perder elementos", () => {
  const ctx = device({ program: { diary: {} }, nube: {}, cloud: fakeCloud() });
  const r = J(ctx.FitCloud._merge(undefined, { program: { s: [{ id: "x" }] }, strength: null }, { program: { s: [{ id: "y" }] }, strength: null }, false));
  assert.deepEqual(r.program.s.map((x) => x.id).sort(), ["x", "y"]);
});

test("sin cambios locales: baja lo de la nube", async () => {
  const cloud = fakeCloud({ program: { diary: { d1: { kcal: 900 } } }, strength: {}, cloud_rev: 5, updated_at: later(0) });
  const base = JSON.stringify({ program: { diary: {} }, strength: {} });
  const ctx = device({ program: { diary: {} }, nube: { cloudRev: 4, base }, cloud });
  await sync(ctx);
  assert.equal(ctx.FitStore.get("program").diary.d1.kcal, 900);
  assert.equal(nubeState(ctx).cloudRev, 5);
  assert.ok(ctx.reloaded >= 1);
});

test("cambios locales sin cambios en la nube: se suben", async () => {
  const base = JSON.stringify({ program: { diary: {} }, strength: {} });
  const cloud = fakeCloud({ program: { diary: {} }, strength: {}, cloud_rev: 3, updated_at: later(-60000) });
  const ctx = device({ program: { diary: { d1: { kcal: 400 } } }, nube: { cloudRev: 3, base, dirty: true }, cloud });
  await sync(ctx);
  assert.equal(cloud.row.program.diary.d1.kcal, 400);
  assert.equal(cloud.row.cloud_rev, 4);
  assert.equal(nubeState(ctx).dirty, false);
});

test("mismo dato cambiado en los dos lados: gana la nube si es más reciente, sin preguntar", async () => {
  const base = JSON.stringify({ program: { diary: { d1: { kcal: 100 } } }, strength: {} });
  const cloud = fakeCloud({ program: { diary: { d1: { kcal: 300 } } }, strength: {}, cloud_rev: 8, updated_at: later(0) });
  const ctx = device({ program: { diary: { d1: { kcal: 200 }, d2: { kcal: 50 } } }, nube: { cloudRev: 7, base, dirty: true, localAt: Date.now() - 3600000 }, cloud });
  await sync(ctx);
  assert.equal(cloud.row.program.diary.d1.kcal, 300);
  assert.equal(cloud.row.program.diary.d2.kcal, 50); // lo que no chocaba se conserva
  assert.equal(ctx.FitStore.get("program").diary.d1.kcal, 300);
});

test("mismo dato cambiado en los dos lados: gana este dispositivo si es más reciente", async () => {
  const base = JSON.stringify({ program: { diary: { d1: { kcal: 100 } } }, strength: {} });
  const cloud = fakeCloud({ program: { diary: { d1: { kcal: 300 } } }, strength: {}, cloud_rev: 8, updated_at: later(-3600000) });
  const ctx = device({ program: { diary: { d1: { kcal: 200 } } }, nube: { cloudRev: 7, base, dirty: true, localAt: Date.now() }, cloud });
  await sync(ctx);
  assert.equal(cloud.row.program.diary.d1.kcal, 200);
  assert.equal(ctx.FitStore.get("program").diary.d1.kcal, 200);
});

test("guardar localmente marca cambios pendientes con la hora", async () => {
  const cloud = fakeCloud({ program: { diary: {} }, strength: {}, cloud_rev: 1, updated_at: later(-1000) });
  const ctx = device({ program: { diary: {} }, nube: { cloudRev: 1, base: JSON.stringify({ program: { diary: {} }, strength: {} }) }, cloud });
  await settle();
  const before = Date.now();
  ctx.FitStore.set("program", { diary: { d9: { kcal: 1 } } });
  await settle(); await settle();
  assert.ok(nubeState(ctx).localAt >= before);
  assert.equal(cloud.row.program.diary.d9.kcal, 1);
});

// ---------- r131 · metas del año y objetivos del ciclo ----------
const LIST = { v: 1, year: 2027, list: [{ id: "leer-20", type: "habit", name: "Leer", done: { "2026-12-06": 1 } }] };
const TARGETS = { kcal: 1800, protein: 120, cardioMin: 180 };

test("r131: dispositivo bloqueado por «Meta inválida» se repara y baja lo nuevo sin perder metas", async () => {
  const old = { diary: { d1: { kcal: 1 } }, sessions: [], goals: LIST };
  const cloud = fakeCloud({ program: { diary: { d1: { kcal: 1 }, d2: { kcal: 2 } }, sessions: [{ id: "s" }], goals: TARGETS }, strength: {}, cloud_rev: 62, updated_at: later(0) });
  const ctx = device({ program: old, nube: { cloudRev: 43, base: JSON.stringify({ program: old, strength: {} }), dirty: false, localAt: 1 }, cloud });
  await sync(ctx);
  for (const p of [J(ctx.FitStore.get("program")), J(cloud.row.program)]) {
    assert.deepEqual(p.goals, TARGETS);
    assert.deepEqual(p.yearGoals, LIST);
    assert.equal(p.diary.d2.kcal, 2);
    assert.equal(p.sessions.length, 1);
  }
  const n = cloud.row.cloud_rev;
  await sync(ctx);
  assert.equal(cloud.row.cloud_rev, n, "no sigue subiendo sin cambios");
});

test("r131: si una versión anterior sube metas mezcladas, se conservan los objetivos", async () => {
  const good = { diary: {}, goals: TARGETS, yearGoals: LIST };
  const cloud = fakeCloud({ program: { diary: { d: { kcal: 9 } }, goals: LIST }, strength: {}, cloud_rev: 9, updated_at: later(0) });
  const ctx = device({ program: good, nube: { cloudRev: 8, base: JSON.stringify({ program: good, strength: {} }) }, cloud });
  await sync(ctx);
  assert.deepEqual(J(cloud.row.program), { diary: { d: { kcal: 9 } }, goals: TARGETS, yearGoals: LIST });
  assert.deepEqual(J(ctx.FitStore.get("program")), J(cloud.row.program));
});

test("r131: datos inválidos en la nube no se aplican", async () => {
  const p = { diary: {} };
  const cloud = fakeCloud({ program: { diary: { malo: 1 } }, strength: {}, cloud_rev: 2, updated_at: later(0) });
  const ctx = device({ program: p, nube: { cloudRev: 1, base: JSON.stringify({ program: p, strength: {} }) }, cloud });
  ctx.FitCalendar = { migrate: (x) => x };
  ctx.FitCore = { validate: (x) => { if (x.diary.malo) throw Error("mal"); } };
  await sync(ctx);
  assert.deepEqual(J(ctx.FitStore.get("program")), p);
});

test("r131: restaurar la copia buena no borra de la nube lo registrado después", async () => {
  const run = { id: "run7", date: "2026-12-07" };
  const now = { diary: {}, sessions: [{ id: "a" }, run] };
  const cloud = fakeCloud({ program: now, strength: {}, cloud_rev: 57, updated_at: later(-1000) });
  const ctx = device({ program: now, nube: { cloudRev: 57, base: JSON.stringify({ program: now, strength: {} }), localAt: Date.now() }, cloud });
  await sync(ctx);
  ctx.localStorage.setItem(KEY + ".ultima-buena", JSON.stringify({ program: { diary: {}, sessions: [{ id: "a" }] }, strength: {}, rev: 1 }));
  ctx.FitStore._restoreGood();
  const again = load(["store.js"], { storage: ctx.localStorage });
  again._fetch = cloud.fetch;
  require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "cloud.js"), "utf8"), again);
  await sync(again);
  assert.deepEqual(J(cloud.row.program.sessions.map((s) => s.id)).sort(), ["a", "run7"]);
});

test('primer enlace conserva lesiones e InBody aunque no existan entrenamientos o comidas locales', async () => {
  const cloud=fakeCloud({program:{diary:{'2026-12-23':{steps:42}}},strength:{},cloud_rev:1,updated_at:later(-5000)});
  const ctx=device({program:{diary:{},injuries:[{id:'inj1',day:'2026-12-01',pain:null}],inbody:[{id:'ib1',day:'2026-12-01',values:{weight:80}}]},nube:{},cloud});
  await sync(ctx);
  assert.equal(cloud.row.program.injuries[0].id,'inj1');
  assert.equal(cloud.row.program.inbody[0].id,'ib1');
  assert.equal(cloud.row.program.diary['2026-12-23'].steps,42);
});
