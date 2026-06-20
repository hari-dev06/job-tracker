import { createClient } from "@libsql/client";

const TURSO_DB_URL = process.env.TURSO_DATABASE_URL!;
const TURSO_DB_TOKEN = process.env.TURSO_AUTH_TOKEN!;

let db: ReturnType<typeof createClient> | null = null;
let initialized = false;

export function getDb() {
  if (!db) {
    db = createClient({ url: TURSO_DB_URL, authToken: TURSO_DB_TOKEN });
  }
  return db;
}

export async function initDb() {
  if (initialized) return;
  const db = getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS applications (
      id         TEXT PRIMARY KEY,
      company    TEXT NOT NULL,
      role       TEXT NOT NULL,
      jd_url     TEXT,
      jd_text    TEXT,
      source     TEXT,
      status     TEXT NOT NULL DEFAULT 'Saved',
      notes      TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  initialized = true;
}
