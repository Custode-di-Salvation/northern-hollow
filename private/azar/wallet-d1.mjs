import { shared } from "./shared-d1.mjs";
import games from "./games.js";
const { round, limit, red, chips, publicHand, Invalid, check } = games;
function rng(n) {
  const u = new Uint32Array(1);
  do {
    crypto.getRandomValues(u);
  } while (u[0] >= 2 ** 32 - (2 ** 32 % n));
  return u[0] % n;
}
// The calling gateway supplies the wallet owner. Do not select it from q.seat.
export async function account(DB, uid, q) {
  if (!Number.isSafeInteger(uid) || uid < 1 || uid > 2147483647)
    return [403, { error: "Accesso riservato." }];
  const sql = (s, ...args) => DB.prepare(s).bind(...args);
  const read = async (attempt = 0) => {
    if (attempt > 6) throw Error("Sala occupata");
    const [head, history, tables, pending] = await DB.batch([
      sql(
        "SELECT v.cents,coalesce(a.rev,0) rev,coalesce(a.seats,'[]') seats FROM azar_available v LEFT JOIN azar_accounts a ON a.owner=v.id WHERE v.id=?",
        uid,
      ),
      sql(
        "SELECT seat,reason,cents/100.0 wallet_delta,chip_delta,created FROM azar_log WHERE owner=? ORDER BY rev DESC LIMIT 50",
        uid,
      ),
      sql("SELECT id,rev,data FROM azar_shared"),
      sql("SELECT * FROM azar_credits WHERE owner=? ORDER BY id LIMIT 8", uid),
    ]);
    const row = head.results[0];
    if (!row || row.cents < 0) return null;
    const seats = JSON.parse(row.seats);
    const game = shared(sql, tables.results, seats, rng);
    const tick = game.tick();
    if (tick || pending.results.length) {
      const ops = game.writes();
      let rev = row.rev;
      for (const c of pending.results) {
        const p = seats.find((x) => x.id === c.seat);
        p.chips += c.amount;
        ops.push(
          sql(
            "UPDATE azar_accounts SET seats=?,rev=rev+1 WHERE owner=? AND rev=?",
            JSON.stringify(seats),
            uid,
            rev,
          ),
          sql(
            "INSERT INTO azar_log(owner,rev,seat,reason,cents,chip_delta) VALUES(?,?,?,?,0,?)",
            uid,
            ++rev,
            p.id,
            c.reason,
            c.amount,
          ),
          sql("DELETE FROM azar_credits WHERE owner=? AND id=?", uid, c.id),
        );
      }
      try {
        await DB.batch(ops);
      } catch (e) {
        if (attempt >= 3) throw e;
      }
      return read(attempt + 1);
    }
    return {
      game,
      linked: true,
      wallet: row.cents / 100,
      rev: row.rev,
      seats,
      log: history.results,
      limit,
      red,
      denominations: chips,
    };
  };
  const show = ({ game, ...s }) => ({
    ...s,
    ...game.view(uid),
    seats: s.seats.map((p) => ({
      ...p,
      salon: game.seat(p.id),
      hand: publicHand(p.hand),
    })),
  });
  const deny = [403, { error: "Portafoglio non disponibile." }];
  const s = await read();
  if (!s) return deny;
  if (q?.action === "state") return [200, { state: show(s) }];
  const stale = (state) => [
    409,
    { error: "Saldo aggiornato. Controllate il tavolo.", state: show(state) },
  ];
  if (q?.rev !== s.rev) return stale(s);
  try {
    let reason,
      delta = 0,
      p = s.seats.find((x) => x.id === q.seat);
    if (q.action === "join") {
      check(typeof q.name === "string");
      const name = q.name.trim().replace(/\s+/gu, " ").normalize("NFC");
      check(
        name.length >= 2 &&
          name.length <= 50 &&
          !/[<>\p{Cc}]/u.test(name) &&
          s.seats.length < 30,
        "Nome non valido.",
      );
      check(
        !s.seats.some((x) => x.name.toLowerCase() === name.toLowerCase()),
        "Ospite già presente.",
      );
      p = { id: s.seats.length + 1, name, chips: 0, hand: null, wheel: null };
      s.seats.push(p);
      reason = "Apertura conto";
    }
    check(p, "Scegliete un ospite.");
    const before = p.chips;
    if (q.action === "buy" || q.action === "redeem") {
      const n = q.amount;
      check(
        typeof n === "number" &&
          n > 0 &&
          Number.isSafeInteger(n * 2) &&
          Number.isSafeInteger(n * 100),
      );
      delta = q.action === "buy" ? -n : n;
      check(s.wallet + delta >= 0 && p.chips >= delta, "Saldo insufficiente.");
      p.chips -= delta;
      reason = delta < 0 ? "Acquisto fiches" : "Riscossione";
    } else if (
      [
        "poker",
        "baccarat",
        "sic",
        "three",
        "threePlay",
        "threeFold",
        "slot",
      ].includes(q.action)
    ) {
      reason = await s.game.play(uid, p, q);
    } else if (q.action !== "join") {
      if (q.action === "spin" && Array.isArray(q.bets))
        q = {
          ...q,
          bets: q.bets.map((b) => ({ key: b?.key, amount: b?.amount })),
        };
      reason = round(p, q, rng);
    }
    const seats = JSON.stringify(s.seats);
    check(seats.length < 900000, "Troppe puntate registrate.");
    // D1 batch rolls back on a duplicate revision or rejected ledger entry.
    try {
      await DB.batch([
        ...s.game.writes(),
        sql(
          "INSERT INTO azar_accounts(owner,rev,seats) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET rev=excluded.rev,seats=excluded.seats WHERE azar_accounts.rev=excluded.rev-1",
          uid,
          s.rev + 1,
          seats,
        ),
        sql(
          "INSERT INTO azar_log(owner,rev,seat,reason,cents,chip_delta) VALUES(?,?,?,?,?,?)",
          uid,
          s.rev + 1,
          p.id,
          reason,
          delta * 100,
          p.chips - before,
        ),
      ]);
    } catch (e) {
      const fresh = await read();
      if (!fresh) return deny;
      if (
        s.game.writes().length ||
        fresh.rev !== s.rev ||
        fresh.wallet !== s.wallet
      )
        return stale(fresh);
      throw e;
    }
    const next = await read();
    return next ? [200, { state: show(next), seat: p.id }] : deny;
  } catch (e) {
    if (e instanceof Invalid) return [400, { error: e.message }];
    throw e;
  }
}
