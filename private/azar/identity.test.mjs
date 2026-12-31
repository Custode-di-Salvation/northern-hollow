import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT, generateKeyPair } from "jose";
import { provider, callback } from "./identity.mjs";
import { forumApi } from "./forum-api.mjs";
import { routes } from "./worker.mjs";
import { sandbox } from "./sandbox.mjs";
const origin = "https://hotel.test",
  issuer = "https://forum.test",
  root = origin + "/members/azar/tavoli/";
const config = {
  origin,
  issuer,
  authorize: issuer + "/start",
  token: issuer + "/token",
  jwks: issuer + "/keys",
  client: "hotel",
  uidClaim: "forum_uid",
};
test("Accesso silenzioso e isolamento delle sessioni con D1", async (t) => {
  const { DB, mf } = await sandbox();
  t.after(() => mf.dispose());
  const { publicKey, privateKey } = await generateKeyPair("ES256");
  const wrong = await generateKeyPair("ES256");
  const codes = new Map();
  const proof = { verifier: "a".repeat(43), nonce: "b".repeat(43) };
  const { resolve } = provider(
    config,
    async (url, options) => {
      assert.equal(url, config.token);
      const code = options.body.get("code");
      const jwt = codes.get(code);
      codes.delete(code);
      if (!jwt || options.body.get("code_verifier") !== proof.verifier)
        return new Response(null, { status: 400 });
      return Response.json({ id_token: jwt });
    },
    publicKey,
  );
  async function issue(extra = {}, key = privateKey) {
    const code = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const jwt = await new SignJWT({
      iss: issuer,
      aud: "hotel",
      sub: "account",
      iat: now,
      exp: now + 60,
      nonce: proof.nonce,
      forum_uid: 7,
      ...extra,
    })
      .setProtectedHeader({ alg: "ES256" })
      .sign(key);
    codes.set(code, jwt);
    return { ...proof, code };
  }
  const call = (proof, viewer = 7) =>
    forumApi(
      new Request(root + "api", {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify({ viewer, proof, action: "state" }),
      }),
      { DB },
      resolve,
    );
  const valid = await issue();
  const r = await call(valid);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).state.wallet, 100.25);
  assert.equal((await call(valid)).status, 401);
  assert.equal((await call(await issue(), 8)).status, 401);
  assert.equal((await call()).status, 401);
  assert.equal((await call(await issue({}, wrong.privateKey))).status, 401);
  assert.equal(
    (await call({ ...(await issue()), verifier: "x".repeat(43) })).status,
    401,
  );
  for (const extra of [
    { exp: 1 },
    { nonce: "other" },
    { iss: "other" },
    { aud: "other" },
    { azp: "other" },
    { forum_uid: null },
    { forum_uid: 8 },
    { iat: 1 },
  ])
    assert.equal((await call(await issue(extra))).status, 401);
  assert.equal(
    (await DB.prepare("SELECT count(*) n FROM journal").first()).n,
    0,
  );
});
test("Il callback è isolato e la pagina configurata richiede la prova", async () => {
  const route = routes(
    config,
    () => new Response("<html><head></head></html>"),
  );
  const r = await route(new Request(root), {});
  assert.match(await r.text(), /azar-login/);
  assert.equal(callback().headers.get("Referrer-Policy"), "no-referrer");
  assert.throws(() => provider({ ...config, token: "http://forum.test" }));
});
