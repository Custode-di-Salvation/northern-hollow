const { DatabaseSync } = require("node:sqlite");
const { rooms } = require("./src/_data/hotel");
const { randomUUID } = require("node:crypto");

function earliest() {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York",
  }).format(new Date());
  return today;
}
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function reservations(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS bookings (
 reference TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, category TEXT NOT NULL,
 unit INTEGER NOT NULL, arrival TEXT NOT NULL, departure TEXT NOT NULL,
 guests INTEGER NOT NULL, character TEXT NOT NULL, companions TEXT, notes TEXT,
 created TEXT DEFAULT CURRENT_TIMESTAMP, cancelled TEXT
 );
 CREATE INDEX IF NOT EXISTS calendar ON bookings(category,arrival,departure);`);
  const conflicts = db.prepare(
    "SELECT DISTINCT unit FROM bookings WHERE category=? AND cancelled IS NULL AND arrival < ? AND departure > ?",
  );
  function units(room, q) {
    if (+q.ospiti > room.max) return [];
    const busy = new Set(
      conflicts.all(room.id, q.partenza, q.arrivo).map((x) => x.unit),
    );
    return Array.from({ length: room.count }, (_, i) => i + 1).filter(
      (n) => !busy.has(n),
    );
  }
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function api(action, q) {
    if (!q || typeof q !== "object") return [400, { error: "Dati mancanti." }];
    if (action === "cancel") {
      const ok =
        typeof q.reference === "string" &&
        db
          .prepare(
            "UPDATE bookings SET cancelled=CURRENT_TIMESTAMP WHERE reference=? AND cancelled IS NULL",
          )
          .run(q.reference).changes;
      return ok
        ? [200, { ok: true }]
        : [
            404,
            { error: "Riferimento non valido o prenotazione già annullata." },
          ];
    }
    if (
      !validDate(q.arrivo) ||
      !validDate(q.partenza) ||
      q.arrivo < earliest() ||
      q.partenza <= q.arrivo ||
      !["1", "2", "3", "4", "5"].includes(q.ospiti)
    )
      return [
        400,
        {
          error:
            "Controllate le date e il numero di ospiti. La partenza deve seguire l’arrivo.",
        },
      ];
    if (action === "availability")
      return [
        200,
        {
          free: Object.fromEntries(
            rooms.map((r) => [r.id, units(r, q).length]),
          ),
        },
      ];
    const room = rooms.find((r) => r.id === q.camera);
    if (
      !room ||
      room.max < +q.ospiti ||
      typeof q.nome !== "string" ||
      !q.nome.trim() ||
      ![q.nome, q.altri, q.note].every(
        (x) => typeof x === "string" && x.length <= 500,
      ) ||
      typeof q.request !== "string" ||
      !/^[-a-f0-9]{36}$/.test(q.request)
    )
      return [
        400,
        {
          error:
            "Controllate il nome dell’ospite principale e la camera scelta.",
        },
      ];
    return transaction(() => {
      const prior = db
        .prepare(
          "SELECT reference,unit,cancelled FROM bookings WHERE request_id=?",
        )
        .get(q.request);
      if (prior)
        return prior.cancelled
          ? [409, { error: "La prenotazione è stata annullata." }]
          : [200, { reference: prior.reference, unit: prior.unit }];
      const unit = units(room, q)[0];
      if (!unit)
        return [
          409,
          {
            error:
              "L’ultima camera è stata appena prenotata. Scegliete un’altra sistemazione o modificate le date.",
          },
        ];
      const reference = randomUUID();
      db.prepare(
        "INSERT INTO bookings(reference,request_id,category,unit,arrival,departure,guests,character,companions,notes) VALUES(?,?,?,?,?,?,?,?,?,?)",
      ).run(
        reference,
        q.request,
        room.id,
        unit,
        q.arrivo,
        q.partenza,
        +q.ospiti,
        q.nome.trim(),
        q.altri,
        q.note,
      );
      return [201, { reference, unit }];
    });
  }
  return { api, close: () => db.close() };
}
module.exports = { reservations, earliest };
