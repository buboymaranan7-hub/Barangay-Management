// Creates/updates all tables in the database that TURSO_DATABASE_URL points to
// (or the local data/*.sqlite file when it is not set). Safe to run repeatedly.
require("dotenv").config();
const db = require("../db");

(async () => {
  await db.initSchema();
  const cols = (await db.prepare("PRAGMA table_info(users)").all()).map((c) => c.name);
  const extra = [
    ["phone", "TEXT"], ["address", "TEXT"], ["residency_status", "TEXT"], ["department", "TEXT"],
    ["notes", "TEXT"], ["last_login_at", "TEXT"], ["welcome_email_sent_at", "TEXT"]
  ];
  for (const [col, type] of extra) {
    if (!cols.includes(col)) await db.exec(`ALTER TABLE users ADD COLUMN ${col} ${type}`);
  }
  const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
  console.log(`Database ready (${tables.length} tables).`);
  process.exit(0);
})().catch((err) => {
  console.error("Database setup failed:", err.message);
  process.exit(1);
});
