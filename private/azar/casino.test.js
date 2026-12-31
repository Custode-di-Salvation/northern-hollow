const { test } = require("node:test");
const assert = require("node:assert/strict");
const { casino, score, payout, shoe } = require("./casino");
const { mkdtempSync, rmSync } = require("node:fs");
function setup(t, options, file = ":memory:") {
  const db = casino(file, options);
  t.after(() => db.close());
  const read = () => db.api("demo", { action: "state" })[1].state;
  const act = (action, data = {}, status = 200) => {
    const [code, result] = db.api("demo", {
      action,
      rev: read().rev,
      seat: 1,
      ...data,
    });
    assert.equal(code, status, result.error);
    return result.state;
  };
  act("join", { name: "Elena" });
  act("buy", { amount: 100 });
  return { db, act, read };
}
test("Conto comune, fiches separate, richieste duplicate e saldi insufficienti", (t) => {
  const { db, act, read } = setup(t);
  const v = read().rev;
  act("join", { name: "Giulia" });
  act("buy", { amount: 900, seat: 2 });
  act("buy", { amount: 1 }, 400);
  act("redeem", { amount: 101 }, 400);
  act("redeem", { amount: 50, rev: v }, 409);
  for (const amount of [null, 0, -1, 0.2, "5", {}, NaN])
    act("buy", { amount }, 400);
  assert.deepEqual(
    read().seats.map((x) => x.chips),
    [100, 900],
  );
  assert.equal(
    db.api("other", { action: "redeem", seat: 1, rev: 0, amount: 10 })[0],
    400,
  );
  act("redeem", { amount: 100 });
  assert.equal(read().wallet, 100);
  assert.equal(read().log.length, 5);
});
test("Tutte le puntate europee, compreso lo zero", () => {
  const numbers = Array.from({ length: 37 }, (_, i) => i);
  for (const key of [
    ...numbers.map(String),
    "rosso",
    "nero",
    "pari",
    "dispari",
    "basso",
    "alto",
    "d1",
    "d2",
    "d3",
    "c1",
    "c2",
    "c3",
  ]) {
    assert.equal(
      numbers.reduce((a, n) => a + payout(key, n), 0),
      36,
      key,
    );
    assert.equal(payout(key, 0), key === "0" ? 36 : 0);
  }
  assert.equal(payout("rosso", 7), 2);
  assert.equal(payout("nero", 17), 2);
  assert.equal(payout("c3", 36), 3);
});
test("Giro con più fiches e controlli sul server", (t) => {
  const { act, read } = setup(t, { rng: () => 7 });
  for (const bets of [
    [],
    [{ key: "37", amount: 5 }],
    [{ key: "nero", amount: -1 }],
    [{ key: "1", amount: 500 }],
    [{ key: "toString", amount: 5 }],
  ])
    act("spin", { bets }, 400);
  act("spin", {
    bets: [
      { key: "7", amount: 1 },
      { key: "rosso", amount: 5 },
      { key: "d1", amount: 5 },
      { key: "pari", amount: 5 },
    ],
  });
  assert.equal(read().seats[0].chips, 145);
  assert.equal(read().seats[0].wheel.net, 45);
});
test("Mazzo e assi", () => {
  assert.equal(new Set(shoe(require("node:crypto").randomInt)).size, 52);
  assert.equal(score(["A♠", "A♦", "9♥"]), 21);
  assert.equal(score(["A♠", "A♦", "9♥", "K♣"]), 21);
});
for (const [title, cards, action, net] of [
  ["naturale", "A♠ 9♦ K♥ 10♣", null, 7.5],
  ["parità", "A♠ A♦ K♥ Q♣", null, 0],
  ["naturale banco", "2♠ A♦ K♥ Q♣", null, -5],
  ["17 morbido del banco", "9♠ A♦ 9♥ 6♣", "stand", 5],
  ["sballo", "9♠ 5♦ 7♥ 10♣ K♣", "hit", -5],
  ["raddoppio", "5♠ 8♦ 6♥ 9♣ K♣", "double", 10],
  ["sballo banco", "10♠ 9♦ 6♥ 7♣ J♣", "stand", 5],
]) {
  test("Blackjack · " + title, (t) => {
    const { act, read } = setup(t, { deck: () => cards.split(" ").reverse() });
    const h = act("deal", { amount: 5 }).seats[0].hand;
    if (action) {
      assert.equal(h.dealer.length, 1);
      assert(!("deck" in h));
      act("deal", { amount: 2 }, 400);
      act(action);
    }
    assert.equal(read().seats[0].chips, 100 + net);
    assert.equal(read().seats[0].hand.net, net);
    act("stand", {}, 400);
    act("redeem", { amount: 100 + net });
    assert.equal(read().wallet, 1000 + net);
  });
}
test("Ripresa della mano da un secondo collegamento e limite sul raddoppio", (t) => {
  const dir = mkdtempSync(require("node:os").tmpdir() + "/azar-");
  t.after(() => rmSync(dir, { recursive: true }));
  const file = dir + "/test.db";
  const { act } = setup(
    t,
    { deck: () => ["5♠", "7♥", "7♠", "6♦", "5♥"] },
    file,
  );
  act("buy", { amount: 900 });
  const state = act("deal", { amount: 1000 });
  act("refill", {}, 400);
  act("double", {}, 400);
  const b = casino(file);
  try {
    const [code, next] = b.api("demo", {
      action: "stand",
      rev: state.rev,
      seat: 1,
    });
    assert.equal(code, 200);
    assert(next.state.seats[0].hand.done);
    act("refill");
  } finally {
    b.close();
  }
});

test("Portafoglio FC · saldo disponibile, cambio atomico e isolamento", (t) => {
  const dir = mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "azar-"),
  );
  const file = dir + "/wallet.sqlite";
  const db = new (require("node:sqlite").DatabaseSync)(file);
  db.exec(`CREATE TABLE wallets(id INTEGER PRIMARY KEY,balance INTEGER,frozen INTEGER);
 CREATE TABLE membership(uid INTEGER,role TEXT);
 CREATE TABLE transfers(sender INTEGER,cents INTEGER,status TEXT);
 CREATE TABLE last_sync(checked INTEGER);
 CREATE TABLE official_data(source TEXT,checked INTEGER);
 CREATE TABLE outer_watch(uid INTEGER,done INTEGER);
 CREATE TABLE journal(ref TEXT PRIMARY KEY, actor,owner,delta,kind,reason,pg,link,day,previous,note,operation,before_balance,after_balance);
 CREATE TRIGGER apply_journal AFTER INSERT ON journal BEGIN UPDATE wallets SET balance=new.after_balance WHERE id=new.owner; END;
 INSERT INTO wallets VALUES(7,15025,0),(8,1000,0);
 INSERT INTO membership VALUES(7,'Cittadini'),(8,'Cittadini');
 INSERT INTO last_sync VALUES(unixepoch());
 INSERT INTO transfers VALUES(7,5000,'In attesa');`);
  const c = casino(file, { linked: true });
  t.after(() => {
    c.close();
    db.close();
    rmSync(dir, { recursive: true });
  });
  const call = (action, rev, amount) =>
    c.api("7", { action, rev, amount, name: "Ada", seat: 1, user: 8 });
  assert.equal(call("state")[1].state.wallet, 100.25);
  assert.equal(call("join", 0)[0], 200);
  assert.equal(call("buy", 1, 101)[0], 400);
  assert.equal(call("buy", 1, 100)[1].state.wallet, 0.25);
  assert.equal(call("buy", 1, 100)[0], 409);
  assert.equal(call("refill", 2)[0], 400);
  assert.equal(
    c.api("8", { action: "redeem", rev: 0, seat: 1, amount: 50 })[0],
    400,
  );
  assert.equal(call("redeem", 2, 50.5)[1].state.wallet, 50.75);
  assert.equal(
    db.prepare("SELECT balance FROM wallets WHERE id=7").get().balance,
    10075,
  );
  db.exec("DROP TRIGGER apply_journal");
  assert.equal(call("buy", 3, 5)[0], 400);
  assert.equal(call("state")[1].state.seats[0].chips, 49.5);
  assert.equal(db.prepare("SELECT count(*) n FROM journal").get().n, 2);
  db.exec("UPDATE wallets SET frozen=1");
  assert.equal(call("state")[0], 400);
});
test("La cassa richiede una firma del gateway valida per la richiesta corrente", async () => {
  const { viewer } = require("./wallet");
  const secret = "a".repeat(32),
    time = Date.now(),
    raw = '{"action":"state"}';
  const { identityHeaders } = await import("./gateway.mjs");
  const req = new Request("https://hotel.test/members/azar/tavoli/api", {
    method: "POST",
    body: raw,
    headers: {
      origin: "https://hotel.test",
      "content-type": "application/json",
      "x-azar-viewer": "8",
    },
  });
  await assert.rejects(identityHeaders(req, async () => null, secret));
  const headers = await identityHeaders(req, async () => 7, secret);
  assert.equal(viewer(headers, raw, secret), "7");
  assert.equal(viewer(headers, raw + " ", secret), null);
  assert.equal(viewer(headers, raw, secret, time + 31000), null);
  assert.equal(viewer({ ...headers, "x-azar-viewer": "8" }, raw, secret), null);
});
