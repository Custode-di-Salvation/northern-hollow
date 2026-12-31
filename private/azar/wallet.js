const { createHmac, timingSafeEqual } = require("node:crypto");

// The trusted gateway must discard incoming identity headers and derive uid
// from its verified viewer session. Bind each assertion to this request.
function viewer(headers, raw, secret, now = Date.now()) {
  const {
    "x-azar-viewer": id,
    "x-azar-time": time,
    "x-azar-signature": signature,
  } = headers;
  if (
    !secret ||
    secret.length < 32 ||
    !/^[1-9]\d{0,14}$/.test(id) ||
    !/^\d{13}$/.test(time) ||
    Math.abs(now - Number(time)) > 30000 ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return null;
  const mac = createHmac("sha256", secret)
    .update(["azar-v1", id, time, raw].join("\n"))
    .digest();
  return timingSafeEqual(mac, Buffer.from(signature, "hex")) ? id : null;
}
function available(db, id) {
  return db
    .prepare(
      `SELECT w.balance - coalesce((SELECT sum(cents) FROM transfers
 WHERE sender=w.id AND status='In attesa'),0) cents
 FROM wallets w JOIN membership m ON m.uid=w.id JOIN last_sync s
 WHERE w.id=? AND w.frozen=0 AND m.role IN ('Amministratori','Moderatori','Master','Cittadini')
 AND s.checked>unixepoch()-93600 AND NOT EXISTS(SELECT 1 FROM official_data WHERE source='groups_failed' AND checked>=s.checked)
 AND NOT EXISTS(SELECT 1 FROM outer_watch WHERE uid=w.id AND done=1)`,
    )
    .get(id)?.cents;
}
function exchange(db, id, rev, delta, reason, name) {
  if (!Number.isSafeInteger(delta)) throw Error("Importo non valido");
  const change = db
    .prepare(
      `INSERT INTO journal(ref,actor,owner,delta,kind,reason,pg,link,day,previous,note,operation,before_balance,after_balance)
 SELECT ?,-1,id,?,'El Azar',?,?,'',date('now'),NULL,'','Inserimento',balance,balance+?
 FROM wallets WHERE id=? AND frozen=0`,
    )
    .run("azar-" + id + "-" + rev, delta, reason, name, delta, id);
  if (change.changes !== 1) throw Error("Cambio non registrato");
}
module.exports = { viewer, available, exchange };
