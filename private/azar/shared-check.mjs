import assert from "node:assert/strict";
import { sandbox } from "./sandbox.mjs";
import { account } from "./wallet-d1.mjs";
const { DB, mf } = await sandbox();
try {
  await DB.prepare("UPDATE wallets SET balance=100000").run();
  const get = async (uid) =>
    (await account(DB, uid, { action: "state" }))[1].state;
  async function go(uid, action, args = {}, status = 200) {
    const s = await get(uid),
      r = s.rooms[0];
    const [code, res] = await account(DB, uid, {
      seat: 1,
      action,
      rev: s.rev,
      ...(r ? { room: r.id, version: r.version } : {}),
      ...args,
    });
    assert.equal(code, status, JSON.stringify(res.error));
    return res.state;
  }
  for (const uid of [7, 8]) {
    await go(uid, "join", { name: "Guest " + uid });
    await go(uid, "buy", { amount: 200 });
  }
  const poker = (uid, move, args = {}, status) =>
    go(
      uid,
      "poker",
      { move, fee: 10, title: "Sala", password: "Rosa", ...args },
      status,
    );
  await poker(7, "create", { tournament: true });
  await poker(8, "join", { password: "errore" }, 400);
  await poker(8, "join");
  await poker(7, "start");
  for (let i = 0; i < 12; i++) {
    let s = await get(7),
      r = s.rooms[0];
    if (r.phase === "end") break;
    if (r.phase === "pause") {
      await DB.prepare(
        "UPDATE azar_shared SET data=json_set(data,'$[0].deadline',0) WHERE id='poker'",
      ).run();
      continue;
    }
    assert.equal(r.players[0].self, true);
    assert.equal(r.players[1].cards.length, 0);
    assert.equal((await get(8)).rooms[0].players[1].self, true);
    assert(!JSON.stringify(r).match(/secret|deck|account/));
    await poker(r.turn === 0 ? 7 : 8, "raise", { amount: 1000 });
    await poker(r.turn === 0 ? 8 : 7, "call");
  }
  const sum = async () =>
    (await get(7)).seats[0].chips + (await get(8)).seats[0].chips;
  assert.equal(await sum(), 400);
  assert.equal((await get(7)).rooms[0].phase, "end");
  assert.equal(
    (
      await DB.prepare(
        "SELECT count(*) n FROM azar_log WHERE reason LIKE 'Torneo%'",
      ).first()
    ).n,
    1,
  );
  await poker(7, "leave");
  await poker(8, "leave");
  await poker(7, "create");
  await poker(8, "join");
  await poker(7, "start");
  await poker(7, "fold");
  await poker(8, "leave");
  await poker(7, "leave");
  assert.equal(await sum(), 400);
  await go(7, "baccarat", { bet: "bank", amount: 10 });
  await go(7, "sic", { bet: "high", amount: 5 });
  const h = await go(7, "three", { amount: 5 });
  assert.equal(h.seats[0].salon.three.bank, undefined);
  await go(7, "threePlay");
  await go(7, "threePlay", {}, 400);
  for (let index = 0; index < 4; index++) {
    const rev = (await get(7)).rev;
    const spin = () =>
      account(DB, 7, { action: "slot", seat: 1, rev, index, amount: 5 });
    const pair = await Promise.all([spin(), spin()]);
    assert.deepEqual(pair.map((x) => x[0]).sort(), [200, 409]);
    assert.equal((await get(8)).jackpot, (await get(7)).jackpot);
  }
  assert.equal(
    (await DB.prepare("SELECT rev FROM azar_shared WHERE id='pool'").first())
      .rev,
    4,
  );
  // Force two different wallets to read the same pool revision.
  let release;
  const barrier = new Promise((resolve) => {
    release = resolve;
  });
  let count = 0;
  const parallel = {
    prepare: DB.prepare.bind(DB),
    batch: async (ops) => {
      const result = await DB.batch(ops);
      if (++count === 2) release();
      await barrier;
      return result;
    },
  };
  const compete = async (uid) =>
    account(parallel, uid, {
      action: "slot",
      seat: 1,
      rev: (await get(uid)).rev,
      index: 2,
      amount: 1,
    });
  const racing = await Promise.all([compete(7), compete(8)]);
  assert.deepEqual(racing.map((r) => r[0]).sort(), [200, 409]);
  assert.equal(
    (await DB.prepare("SELECT rev FROM azar_shared WHERE id='pool'").first())
      .rev,
    5,
  );
  await go(7, "redeem", { amount: 20 });
  assert.equal((await get(7)).wallet, 770);
  console.log("D1 · nuovi giochi, concorrenza, torneo e riscossione OK");
} finally {
  await mf.dispose();
}
