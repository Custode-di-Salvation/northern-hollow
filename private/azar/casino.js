const { DatabaseSync } = require("node:sqlite");
const { randomInt } = require("node:crypto");

const {
  round,
  red,
  chips,
  limit,
  Invalid,
  check,
  publicHand,
  shoe,
  score,
  payout,
} = require("./games");
// Every balance is an integer multiple of 0.5. A natural on a one-chip stake pays 1.5.
const bridge = require("./wallet");
function casino(
  file,
  {
    linked = false,
    rng = randomInt,
    deck = () => shoe(rng),
    now = Date.now,
  } = {},
) {
  const db = new DatabaseSync(file);
  if (linked) bridge.available(db, "0");
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0, wallet REAL NOT NULL DEFAULT 1000 CHECK(wallet>=0));
 CREATE TABLE IF NOT EXISTS seats (id INTEGER PRIMARY KEY, account TEXT NOT NULL, name TEXT NOT NULL, chips REAL NOT NULL DEFAULT 0 CHECK(chips>=0), hand TEXT, wheel TEXT, UNIQUE(account,name COLLATE NOCASE));
 CREATE TABLE IF NOT EXISTS movements (account TEXT,rev INTEGER,seat INTEGER,reason TEXT,wallet_delta REAL,chip_delta REAL,wallet REAL,chips REAL,created INTEGER DEFAULT(unixepoch()),PRIMARY KEY(account,rev));`);
  const sql = (s) => db.prepare(s);
  if (!linked)
    db.exec(`CREATE TABLE IF NOT EXISTS salon(id INTEGER PRIMARY KEY,data TEXT);
  CREATE TABLE IF NOT EXISTS jackpot(id INTEGER PRIMARY KEY,amount INTEGER);
  INSERT OR IGNORE INTO jackpot VALUES(1,10000);
  CREATE TABLE IF NOT EXISTS holdem(id TEXT PRIMARY KEY,data TEXT);`);
  const extra = !linked && localSalon(sql, rng, deck);
  const poker = !linked && localPoker(sql, deck, now);
  function snapshot(id) {
    const a = sql("SELECT rev,wallet FROM accounts WHERE id=?").get(id);
    const seats = sql(
      "SELECT id,name,chips,hand,wheel FROM seats WHERE account=? ORDER BY id",
    )
      .all(id)
      .map((p) => ({
        ...p,
        salon: linked ? {} : extra.view(p.id),
        hand: publicHand(JSON.parse(p.hand)),
        wheel: JSON.parse(p.wheel),
      }));
    const log = sql(
      "SELECT seat,reason,wallet_delta,chip_delta,created FROM movements WHERE account=? ORDER BY rev DESC LIMIT 50",
    ).all(id);
    return {
      linked,
      ...a,
      seats,
      log,
      limit,
      denominations: chips,
      red,
      ...(linked
        ? {}
        : {
            jackpot: extra.pool() / 10,
            rooms: poker.lobby(id),
            strips: require("./salon").strip,
            pays: require("./salon").factors,
          }),
    };
  }
  function update(id, q) {
    const a = sql("SELECT rev,wallet FROM accounts WHERE id=?").get(id);
    if (a.rev !== q.rev)
      return [
        409,
        {
          error:
            "Il saldo è cambiato. Controllate il tavolo prima di continuare.",
          state: snapshot(id),
        },
      ];
    let reason;
    if (q.action === "join") {
      check(typeof q.name === "string");
      const name = q.name.trim().replace(/\s+/gu, " ").normalize("NFC");
      check(
        name.length >= 2 && name.length <= 50 && !/[<>\p{Cc}]/u.test(name),
        "Indicate un nome da 2 a 50 caratteri.",
      );
      check(
        sql("SELECT count(*) n FROM seats WHERE account=?").get(id).n < 30,
        "Numero massimo di nominativi raggiunto.",
      );
      const r = sql(
        "INSERT OR IGNORE INTO seats(account,name) VALUES(?,?)",
      ).run(id, name);
      check(r.changes, "Nome già presente. Selezionatelo dall’elenco.");
      q.seat = r.lastInsertRowid;
      reason = "Apertura conto";
    }
    check(Number.isSafeInteger(q.seat));
    const p = sql("SELECT * FROM seats WHERE id=? AND account=?").get(
      q.seat,
      id,
    );
    check(p, "Scegliete un ospite.");
    p.hand = JSON.parse(p.hand);
    p.wheel = JSON.parse(p.wheel);
    const wallet = a.wallet,
      prior = p.chips;
    const amount = q.amount;
    switch (q.action) {
      case "join":
        break;
      case "buy":
      case "redeem": {
        check(
          Number.isSafeInteger(amount * 2) &&
            typeof amount === "number" &&
            amount > 0,
          "Importo positivo, in multipli di 0,50.",
        );
        const delta = q.action === "buy" ? amount : -amount;
        check(delta <= a.wallet && -delta <= p.chips, "Saldo insufficiente.");
        a.wallet -= delta;
        p.chips += delta;
        reason = delta > 0 ? "Acquisto fiches" : "Riscossione";
        break;
      }
      case "poker": {
        check(!linked);
        reason = poker.act(id, p, q);
        if (p.chips === prior)
          return [200, { state: snapshot(id), seat: p.id }];
        break;
      }
      case "baccarat":
      case "sic":
      case "three":
      case "threeFold":
      case "threePlay":
      case "slot":
        check(!linked);
        reason = extra.play(p, q);
        break;
      case "refill": {
        check(!linked);
        check(
          !poker.lobby(id).some((x) => x.mine) &&
            !snapshot(id).seats.some(
              (x) => x.salon.three && !x.salon.three.done,
            ),
          "Concludete prima le partite in corso.",
        );
        const total = sql(
          "SELECT coalesce(sum(chips),0) n FROM seats WHERE account=?",
        ).get(id).n;
        check(
          wallet + total < 1 &&
            !sql(
              "SELECT 1 FROM seats WHERE account=? AND json_extract(hand,'$.done')=0",
            ).get(id),
          "Il credito è ancora disponibile.",
        );
        a.wallet = 1000;
        reason = "Nuovo credito di prova";
        break;
      }
      default:
        reason = round(p, q, rng, deck);
    }
    const rev = a.rev + 1;
    if (linked && a.wallet !== wallet) {
      const delta = Math.round((a.wallet - wallet) * 100);
      bridge.exchange(db, id.slice(3), rev, delta, reason, p.name);
      check(
        bridge.available(db, id.slice(3)) === Math.round(a.wallet * 100),
        "Cambio non disponibile.",
      );
    }
    sql("UPDATE accounts SET rev=?,wallet=? WHERE id=?").run(rev, a.wallet, id);
    sql("UPDATE seats SET chips=?,hand=?,wheel=? WHERE id=?").run(
      p.chips,
      JSON.stringify(p.hand),
      JSON.stringify(p.wheel),
      p.id,
    );
    sql(
      "INSERT INTO movements(account,rev,seat,reason,wallet_delta,chip_delta,wallet,chips) VALUES(?,?,?,?,?,?,?,?)",
    ).run(
      id,
      rev,
      p.id,
      reason,
      a.wallet - wallet,
      p.chips - prior,
      a.wallet,
      p.chips,
    );
    return [200, { state: snapshot(id), seat: p.id }];
  }
  function api(id, q) {
    if (!q || typeof q.action !== "string")
      return [400, { error: "Richiesta non valida." }];
    db.exec("BEGIN IMMEDIATE");
    try {
      if (linked) {
        check(/^[1-9]\d{0,14}$/.test(id));
        const cents = bridge.available(db, id);
        check(
          Number.isSafeInteger(cents) && cents >= 0,
          "Portafoglio non disponibile.",
        );
        id = "fc:" + id;
        sql(
          "INSERT INTO accounts(id,wallet) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET wallet=excluded.wallet",
        ).run(id, cents / 100);
      } else sql("INSERT OR IGNORE INTO accounts(id) VALUES(?)").run(id);
      if (!linked) poker.tick();
      const result =
        q.action === "state" ? [200, { state: snapshot(id) }] : update(id, q);
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      if (e instanceof Invalid) return [400, { error: e.message }];
      throw e;
    }
  }
  return { api, close: () => db.close() };
}
module.exports = { casino, score, payout, shoe };
function localPoker(sql, deck, now) {
  const { randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");
  return require("./poker").poker(
    {
      newId: () => randomBytes(8).toString("hex"),
      password: (value, id) => scryptSync(value, id, 32).toString("hex"),
      matches: (a, b) =>
        timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex")),
      rooms: () =>
        sql("SELECT data FROM holdem")
          .all()
          .map((row) => JSON.parse(row.data)),
      store: (r) =>
        sql("INSERT OR REPLACE INTO holdem VALUES(?,?)").run(
          r.id,
          JSON.stringify(r),
        ),
      remove: (id) => sql("DELETE FROM holdem WHERE id=?").run(id),
      credit: function credit(p, amount, reason) {
        if (!amount) return;
        sql("UPDATE seats SET chips=chips+? WHERE id=?").run(amount, p.id);
        sql("UPDATE accounts SET rev=rev+1 WHERE id=?").run(p.account);
        sql(
          "INSERT INTO movements(account,rev,seat,reason,wallet_delta,chip_delta,wallet,chips) SELECT a.id,a.rev,s.id,?,0,?,a.wallet,s.chips FROM accounts a JOIN seats s ON s.account=a.id WHERE s.id=?",
        ).run(reason, amount, p.id);
      },
    },
    deck,
    now,
  );
}
function localSalon(sql, rng, deck) {
  return require("./salon").salon(
    {
      get: (id) =>
        JSON.parse(
          sql("SELECT data FROM salon WHERE id=?").get(id)?.data || "{}",
        ),
      pool: () => sql("SELECT amount FROM jackpot WHERE id=1").get().amount,
      setPool: (amount) =>
        sql("UPDATE jackpot SET amount=? WHERE id=1").run(amount),
      put: (id, data) =>
        sql("INSERT OR REPLACE INTO salon VALUES(?,?)").run(
          id,
          JSON.stringify(data),
        ),
    },
    rng,
    deck,
  );
}
