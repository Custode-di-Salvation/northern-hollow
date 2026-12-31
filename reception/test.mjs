import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import worker from "./worker.mjs";
const mf = new Miniflare({
  modules: true,
  script: "export default {fetch(){return new Response()}}",
  d1Databases: ["DB"],
});
try {
  const DB = await mf.getD1Database("DB");
  for (const part of readFileSync(
    new URL("./schema.sql", import.meta.url),
    "utf8",
  )
    .trim()
    .split(/;\s*(?=CREATE)/))
    await DB.prepare(part).run();
  const data = {
    arrivo: "2099-01-01",
    partenza: "2099-01-04",
    ospiti: "2",
    camera: "horne",
    nome: "Test",
    altri: "",
    note: "",
  };
  const call = (action, patch = {}) =>
    worker.fetch(
      new Request("https://example.test/api/" + action, {
        method: "POST",
        headers: {
          origin: "https://northen-hollow.netlify.app",
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...data, ...patch }),
      }),
      { DB },
    );
  const free = async () =>
    (await (await call("availability")).json()).free.horne;
  assert.equal(await free(), 1);
  const ids = [crypto.randomUUID(), crypto.randomUUID()];
  const results = await Promise.all(
    ids.map((request) => call("book", { request })),
  );
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);
  const i = results.findIndex((r) => r.ok);
  const receipt = await results[i].json();
  assert.deepEqual(
    await (await call("book", { request: ids[i] })).json(),
    receipt,
  );
  assert.equal(await free(), 0);
  assert.equal((await call("cancel", receipt)).status, 200);
  assert.equal(await free(), 1);
  console.log("Reception D1 OK");
} finally {
  await mf.dispose();
}
