// Copies the data from the local file data/barangay-lost-found.sqlite into the Turso database
// that TURSO_DATABASE_URL points to. Run `npm.cmd run db:init` first. Safe to re-run (skips existing rows).
require("dotenv").config();
const path = require("path");
const { createClient } = require("@libsql/client");

if (!process.env.TURSO_DATABASE_URL) {
  console.error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env first.");
  process.exit(1);
}
const db = require("../db");
const dst = db.client;
const src = createClient({ url: "file:" + path.join(__dirname, "..", "data", "barangay-lost-found.sqlite") });
const SKIP = new Set(["sqlite_sequence", "sessions", "private_files"]);

async function columnsOf(client, table) {
  const r = await client.execute(`PRAGMA table_info(${table})`);
  return r.rows.map((row) => row[1]);
}

(async () => {
  const srcTables = (await src.execute("SELECT name FROM sqlite_master WHERE type='table'")).rows
    .map((r) => r[0]).filter((n) => !SKIP.has(n) && !n.startsWith("sqlite_"));
  const dstTables = new Set((await dst.execute("SELECT name FROM sqlite_master WHERE type='table'")).rows.map((r) => r[0]));
  const tables = srcTables.filter((t) => dstTables.has(t));

  // parents before children
  const parents = {};
  for (const t of tables) {
    const fk = await dst.execute(`PRAGMA foreign_key_list(${t})`);
    parents[t] = [...new Set(fk.rows.map((r) => r[2]))].filter((p) => p !== t && tables.includes(p));
  }
  const ordered = [];
  while (ordered.length < tables.length) {
    const before = ordered.length;
    for (const t of tables) {
      if (!ordered.includes(t) && parents[t].every((p) => ordered.includes(p))) ordered.push(t);
    }
    if (ordered.length === before) { for (const t of tables) if (!ordered.includes(t)) ordered.push(t); }
  }

  for (const t of ordered) {
    const srcCols = await columnsOf(src, t);
    const dstCols = new Set(await columnsOf(dst, t));
    const cols = srcCols.filter((c) => dstCols.has(c));
    const rows = (await src.execute(`SELECT ${cols.map((c) => `"${c}"`).join(",")} FROM ${t}`)).rows;
    const sql = `INSERT OR IGNORE INTO ${t} (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map(() => "?").join(",")})`;
    for (let i = 0; i < rows.length; i += 100) {
      const batch = rows.slice(i, i + 100).map((row) => ({ sql, args: cols.map((_, k) => (row[k] === undefined ? null : row[k])) }));
      await dst.batch(batch, "write");
    }
    console.log(`${t}: ${rows.length} row(s)`);
  }
  console.log("Import finished.");
  process.exit(0);
})().catch((e) => { console.error("Import failed:", e.message); process.exit(1); });
