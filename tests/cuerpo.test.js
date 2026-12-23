"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./harness");
const row = (x = {}) => ({ id: "do1", region: "Rodilla derecha", title: "Prueba", phase: "Activa", pain: 4, day: "2026-01-05", ...x });
const base = (injuries) => ({ start: "2026-01-05", initialWeight: 80, weeks: {}, sessions: [], diary: {}, injuries });
test("r150: valida los registros del muñequito", () => {
  const { FitCore } = load(["store.js", "macros.js", "core.js", "calendar.js"], { storage: {} });
  assert.ok(FitCore.validate(base([row(), row({ id: "do2", pain: null, region: "" })])));
  for (const bad of [[row({ pain: 11 })], [row({ phase: "x" })], [row({ day: "2026-02-31" })], [row(), row()], {}])
    assert.throws(() => FitCore.validate(base(bad)), /dolor/);
});
