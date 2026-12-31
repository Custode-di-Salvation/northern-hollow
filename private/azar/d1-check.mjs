import assert from "node:assert/strict";
import { forumApi } from "./forum-api.mjs";
import { sandbox } from "./sandbox.mjs";
const { DB, mf } = await sandbox();
try {
  async function call(
    action,
    rev,
    amount,
    viewer = 7,
    resolve,
    origin = "http://127.0.0.1",
  ) {
    const r = await forumApi(
      new Request(origin + "/members/azar/tavoli/api", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({
          viewer,
          user: 8,
          action,
          rev,
          amount,
          seat: 1,
          name: "Ada",
          stake: 1,
          bets: [{ key: "rosso", amount: 1 }],
        }),
      }),
      { AZAR_SANDBOX_DB: DB, DB },
      resolve,
    );
    return { status: r.status, ...(await r.json()) };
  }
  assert.equal(
    (await call("state", 0, 0, 7, null, "https://hotel.test")).status,
    401,
  );
  assert.equal(
    (await call("state", 0, 0, 7, async () => 8, "https://hotel.test")).status,
    401,
  );
  assert.equal(
    (await call("state", 0, 0, 7, async () => 7, "https://hotel.test")).state
      .wallet,
    100.25,
  );
  assert.equal((await call("join", 0)).status, 200);
  assert.equal((await call("buy", 1, 101)).status, 400);
  const pair = await Promise.all([call("buy", 1, 100), call("buy", 1, 100)]);
  assert.deepEqual(pair.map((x) => x.status).sort(), [200, 409]);
  assert.equal((await call("state", 0, 0, 8)).state.seats.length, 0);
  assert.equal((await call("redeem", 2, 50.5)).state.wallet, 50.75);
  assert.equal((await call("spin", 3)).status, 200);
  const hand = await call("deal", 4, 1);
  assert.equal(hand.status, 200);
  assert(!JSON.stringify(hand).includes('"deck"'));
  assert.equal((await call("refill", 5)).status, 400);
  assert.equal(
    (await DB.prepare("SELECT count(*) n FROM journal").first()).n,
    2,
  );
  await DB.prepare("DROP TRIGGER apply_journal").run();
  await assert.rejects(call("buy", 5, 1), /azar journal/);
  assert.equal((await call("state")).state.rev, 5);
  await DB.prepare("UPDATE wallets SET frozen=1").run();
  assert.equal((await call("state")).status, 403);
  console.log("D1 OK");
} finally {
  await mf.dispose();
}
