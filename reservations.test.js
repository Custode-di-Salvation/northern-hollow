const { test } = require("node:test");
const assert = require("node:assert/strict");
const { reservations, earliest } = require("./reservations");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const dir = mkdtempSync(tmpdir() + "/gnh-");
const file = dir + "/test.db";
test("Disponibilità condivisa, persistenza, limiti, annullamento", (t) => {
  const a = reservations(file),
    b = reservations(file);
  t.after(() => {
    a.close();
    b.close();
    rmSync(dir, { recursive: true });
  });
  const arrivo = earliest();
  const plus = (n) =>
    new Date(Date.parse(arrivo) + n * 86400000).toISOString().slice(0, 10);
  const q = {
    arrivo,
    partenza: plus(2),
    ospiti: "2",
    camera: "horne",
    nome: "PG test",
    altri: "",
    note: "",
    request: randomUUID(),
  };
  const check = (patch = {}) =>
    b.api("availability", { ...q, ...patch })[1].free;
  assert.equal(
    Object.values(check()).reduce((a, b) => a + b),
    84,
  );
  for (const patch of [
    { partenza: arrivo },
    { arrivo: "2027-02-29" },
    { ospiti: "5" },
    { nome: " " },
    { camera: "none" },
  ])
    assert.equal(a.api("book", { ...q, ...patch })[0], 400);
  const [status, result] = a.api("book", q);
  assert.equal(status, 201);
  assert.deepEqual(b.api("book", q)[1], result);
  assert.equal(b.api("book", { ...q, request: randomUUID() })[0], 409);
  assert.equal(check({ arrivo: plus(1), partenza: plus(3) }).horne, 0);
  assert.equal(check({ arrivo: plus(2), partenza: plus(3) }).horne, 1);
  const c = reservations(file);
  assert.equal(c.api("availability", q)[1].free.horne, 0);
  c.close();
  assert.equal(a.api("cancel", { reference: randomUUID() })[0], 404);
  assert.equal(a.api("cancel", result)[0], 200);
  assert.equal(check().horne, 1);
  for (let i = 0; i < 8; i++)
    assert.equal(
      a.api("book", { ...q, camera: "attic", request: randomUUID() })[0],
      201,
    );
  assert.equal(check().attic, 0);
  assert.equal(check({ ospiti: "5" }).family, 4);
});
