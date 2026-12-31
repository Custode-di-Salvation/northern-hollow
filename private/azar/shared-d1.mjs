import games from "./games.js";
import cards from "./poker.js";
import house from "./salon.js";
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
async function derive(value, id) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations: 100000,
        salt: enc.encode(id),
      },
      key,
      256,
    ),
  );
}
export function shared(sql, rows, seats, rng) {
  const versions = new Map(rows.map((row) => [row.id, row]));
  const data = (id) => JSON.parse(versions.get(id)?.data ?? "null");
  const rooms = new Map((data("poker") || []).map((r) => [r.id, r]));
  const credits = [];
  let pool = data("pool") ?? 10000,
    dirty = false,
    spun = false,
    hash;
  const deck = () => games.shoe(rng);
  const id = hex(crypto.getRandomValues(new Uint8Array(16)));
  const poker = cards.poker(
    {
      rooms: () => Array.from(rooms.values()),
      store: (r) => {
        dirty = true;
        rooms.set(r.id, r);
      },
      remove: (id) => {
        dirty = true;
        rooms.delete(id);
      },
      credit: (p, amount, reason) => {
        if (amount)
          credits.push({ owner: p.account, seat: p.id, amount, reason });
      },
      newId: () => id,
      password: () => hash,
      matches: (a, b) => {
        if (!a || a.length !== b.length) return false;
        let diff = 0;
        for (let i = 0; i < a.length; i++)
          diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
        return diff === 0;
      },
    },
    deck,
  );
  const salon = house.salon(
    {
      get: (id) => structuredClone(seats.find((s) => s.id === id).salon || {}),
      put: (id, data) => {
        seats.find((s) => s.id === id).salon = data;
      },
      pool: () => pool,
      setPool: (n) => {
        pool = n;
        spun = true;
      },
    },
    rng,
    deck,
  );
  // A stale writer violates NOT NULL and rolls back the entire D1 batch.
  function write(key, value) {
    const json = JSON.stringify(value);
    games.check(
      new TextEncoder().encode(json).length < 900000,
      "Sala al completo.",
    );
    return sql(
      "INSERT INTO azar_shared(id,rev,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=CASE WHEN azar_shared.rev+1=excluded.rev THEN excluded.rev ELSE NULL END",
      key,
      (versions.get(key)?.rev || 0) + 1,
      json,
    );
  }
  return {
    tick() {
      poker.tick();
      return dirty;
    },
    writes() {
      const ops = [];
      if (dirty) ops.push(write("poker", [...rooms.values()]));
      if (spun) ops.push(write("pool", pool));
      if (credits.length)
        ops.push(
          sql(
            "INSERT INTO azar_credits(owner,seat,amount,reason) SELECT value->>'$.owner',value->>'$.seat',value->>'$.amount',value->>'$.reason' FROM json_each(?)",
            JSON.stringify(credits),
          ),
        );
      return ops;
    },
    view: (uid) => ({
      rooms: poker.lobby(uid),
      jackpot: pool / 10,
      pays: house.factors,
      strips: house.strip,
    }),
    seat: (id) => salon.view(id),
    async play(uid, p, q) {
      if (q.action !== "poker") return salon.play(p, q);
      if (["create", "join"].includes(q.move) && q.password) {
        games.check(typeof q.password === "string" && q.password.length <= 80);
        if (q.move === "join") games.check(rooms.has(q.room));
        hash = await derive(q.password, q.move === "create" ? id : q.room);
      }
      return poker.act(uid, p, q);
    },
  };
}
