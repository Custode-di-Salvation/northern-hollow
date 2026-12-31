import hotel from "../src/_data/hotel.js";
import dates from "./dates.cjs";
const { rooms } = hotel;
const { earliest, validDate } = dates;
const reply = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const bad = () =>
  reply(400, {
    error: "Controllate le date, il numero di ospiti e i dati inseriti.",
  });
export default {
  async fetch(req, { DB }) {
    const action = new URL(req.url).pathname;
    if (
      req.method !== "POST" ||
      req.headers.get("Origin") !== "https://northen-hollow.netlify.app" ||
      req.headers.get("Content-Type") !== "application/json"
    )
      return reply(403, { error: "Accesso non disponibile." });
    let q;
    try {
      const raw = await req.text();
      if (raw.length > 8192) return bad();
      q = JSON.parse(raw);
    } catch {
      return bad();
    }
    if (!q || typeof q !== "object") return bad();
    const sql = (s, ...args) => DB.prepare(s).bind(...args);
    try {
      if (action === "/api/cancel") {
        if (typeof q.reference !== "string" || q.reference.length !== 36)
          return bad();
        const result = await sql(
          "UPDATE bookings SET cancelled=CURRENT_TIMESTAMP WHERE reference=? AND cancelled IS NULL",
          q.reference,
        ).run();
        return result.meta.changes
          ? reply(200, { ok: true })
          : reply(404, {
              error: "Riferimento non valido o prenotazione già annullata.",
            });
      }
      if (
        !validDate(q.arrivo) ||
        !validDate(q.partenza) ||
        q.arrivo < earliest() ||
        q.partenza <= q.arrivo ||
        !["1", "2", "3", "4", "5"].includes(q.ospiti)
      )
        return bad();
      if (action === "/api/availability") {
        const taken = await sql(
          "SELECT category,count(DISTINCT unit) n FROM bookings WHERE cancelled IS NULL AND arrival<? AND departure>? GROUP BY category",
          q.partenza,
          q.arrivo,
        ).all();
        const busy = new Map(taken.results.map((x) => [x.category, x.n]));
        return reply(200, {
          free: Object.fromEntries(
            rooms.map((r) => [
              r.id,
              r.max < +q.ospiti
                ? 0
                : Math.max(0, r.count - (busy.get(r.id) || 0)),
            ]),
          ),
        });
      }
      const room = rooms.find((r) => r.id === q.camera);
      if (
        action !== "/api/book" ||
        !room ||
        room.max < +q.ospiti ||
        ![q.nome, q.altri, q.note].every(
          (x) => typeof x === "string" && x.length <= 500,
        ) ||
        !q.nome.trim() ||
        typeof q.request !== "string" ||
        !/^[-a-f0-9]{36}$/.test(q.request)
      )
        return bad();
      const ref = crypto.randomUUID();
      const [_, result] = await DB.batch([
        sql(
          `INSERT INTO bookings(reference,request_id,category,unit,arrival,departure,guests,character,companions,notes)
 SELECT ?,?,?,u.value,?,?,?,?,?,? FROM json_each(?) u
 WHERE NOT EXISTS(SELECT 1 FROM bookings WHERE request_id=?)
 AND NOT EXISTS(SELECT 1 FROM bookings WHERE category=? AND unit=u.value AND cancelled IS NULL AND arrival<? AND departure>?)
 ORDER BY u.value LIMIT 1`,
          ref,
          q.request,
          room.id,
          q.arrivo,
          q.partenza,
          +q.ospiti,
          q.nome.trim(),
          q.altri,
          q.note,
          JSON.stringify(Array.from({ length: room.count }, (_, i) => i + 1)),
          q.request,
          room.id,
          q.partenza,
          q.arrivo,
        ),
        sql(
          "SELECT reference,unit,cancelled FROM bookings WHERE request_id=?",
          q.request,
        ),
      ]);
      const row = result.results[0];
      if (!row || row.cancelled)
        return reply(409, {
          error: row
            ? "Prenotazione annullata."
            : "Camera non più disponibile. Scegliete un’altra sistemazione.",
        });
      return reply(row.reference === ref ? 201 : 200, {
        reference: row.reference,
        unit: row.unit,
      });
    } catch {
      return reply(503, {
        error: "La reception non è raggiungibile. Riprovate tra poco.",
      });
    }
  },
};
