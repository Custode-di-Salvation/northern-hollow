// Run with Miniflare installed locally. No remote bindings.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const { Miniflare } = createRequire(import.meta.url)("miniflare");
export async function sandbox() {
  const mf = new Miniflare({
    modules: true,
    script: "export default {fetch(){return new Response()}}",
    d1Databases: ["DB"],
  });
  try {
    const DB = await mf.getD1Database("DB");
    const schema = `CREATE TABLE wallets(id INTEGER PRIMARY KEY,balance INTEGER,frozen INTEGER);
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
 INSERT INTO transfers VALUES(7,5000,'In attesa');`;
    for (const part of (
      schema +
      "\n" +
      readFileSync(new URL("./wallet-d1.sql", import.meta.url), "utf8")
    )
      .replace(/^--.*$/gm, "")
      .split(
        /;\s*\n(?= *(?:CREATE|INSERT INTO (?:wallets|membership|last_sync|transfers)))/,
      )) {
      await DB.prepare(part.trim()).run();
    }
    return { DB, mf };
  } catch (e) {
    await mf.dispose();
    throw e;
  }
}
