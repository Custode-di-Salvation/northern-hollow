-- Apply only to a wallet database. One INSERT commits both sides of an exchange.
CREATE TABLE IF NOT EXISTS azar_accounts(
 owner INTEGER PRIMARY KEY REFERENCES wallets(id), rev INTEGER NOT NULL,
 seats TEXT NOT NULL CHECK(json_valid(seats))
);
CREATE TABLE IF NOT EXISTS azar_log(
 owner INTEGER NOT NULL, rev INTEGER NOT NULL, seat INTEGER NOT NULL,
 reason TEXT NOT NULL, cents INTEGER NOT NULL, chip_delta REAL NOT NULL,
 created INTEGER DEFAULT(unixepoch()), PRIMARY KEY(owner,rev)
);
CREATE VIEW IF NOT EXISTS azar_available AS
 SELECT w.id, w.balance-coalesce((SELECT sum(cents) FROM transfers WHERE sender=w.id AND status='In attesa'),0) AS cents
 FROM wallets w JOIN membership m ON m.uid=w.id
 WHERE w.frozen=0 AND m.role IN ('Amministratori','Moderatori','Master','Cittadini','Utente','Newcomers')
 AND EXISTS(SELECT 1 FROM last_sync WHERE checked>unixepoch()-93600)
 AND NOT EXISTS(SELECT 1 FROM official_data WHERE source='groups_failed' AND checked>=(SELECT checked FROM last_sync))
 AND NOT EXISTS(SELECT 1 FROM outer_watch WHERE uid=w.id AND done=1);
CREATE TRIGGER IF NOT EXISTS azar_change AFTER INSERT ON azar_log BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM azar_available WHERE id=new.owner AND cents>=max(0,-new.cents))
 THEN RAISE(ABORT,'azar unavailable') END;
 INSERT INTO journal(ref,actor,owner,delta,kind,reason,pg,link,day,previous,note,operation,before_balance,after_balance)
 SELECT 'azar-d1-'||w.id||'-'||new.rev,-1,w.id,new.cents,'El Azar',new.reason,
 json_extract(a.seats,'$['||(new.seat-1)||'].name'),'',date('now'),NULL,'','Inserimento',w.balance,w.balance+new.cents
 FROM wallets w JOIN azar_accounts a ON a.owner=w.id
 WHERE w.id=new.owner AND new.cents<>0;
 SELECT CASE WHEN new.cents<>0 AND NOT EXISTS(
 SELECT 1 FROM journal j JOIN wallets w ON w.id=j.owner WHERE j.ref='azar-d1-'||new.owner||'-'||new.rev AND j.after_balance=w.balance AND j.delta=new.cents)
 THEN RAISE(ABORT,'azar journal') END;
END;
CREATE TABLE IF NOT EXISTS azar_shared(
 id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE IF NOT EXISTS azar_credits(
 id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL, seat INTEGER NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>0), reason TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS azar_credits_owner ON azar_credits(owner,id);
