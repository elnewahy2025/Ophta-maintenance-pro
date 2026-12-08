import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

type GlobalDb = typeof globalThis & { __irisopsDb?: Database.Database };

const globalDb = globalThis as GlobalDb;

export const DATA_DIR = path.resolve(process.env.IRISOPS_DATA_DIR || path.join(process.cwd(), "data"));
export const DB_PATH = path.join(DATA_DIR, "irisops.db");
const DEMO_DB_PATH = process.env.IRISOPS_DEMO_DB ? path.resolve(process.env.IRISOPS_DEMO_DB) : null;

function applyMigrations(db: Database.Database) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
  );
  const migrationsDir = path.join(process.cwd(), "db", "migrations");
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Database migrations not found at ${migrationsDir}`);
  }
  const applied = new Set(
    (db.prepare("SELECT id FROM schema_migrations").all() as { id: string }[]).map((row) => row.id)
  );
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const run = db.transaction(() => {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)").run(
        file,
        new Date().toISOString()
      );
    });
    run();
  }
}

function openDatabase(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (DEMO_DB_PATH && DEMO_DB_PATH !== DB_PATH && !fs.existsSync(DB_PATH) && fs.existsSync(DEMO_DB_PATH)) {
    fs.copyFileSync(DEMO_DB_PATH, DB_PATH);
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  applyMigrations(db);
  try {
    fs.chmodSync(DB_PATH, 0o600);
  } catch {
    // Best effort on platforms that do not support POSIX modes.
  }
  return db;
}

export function getDb(): Database.Database {
  if (!globalDb.__irisopsDb) {
    globalDb.__irisopsDb = openDatabase();
  }
  return globalDb.__irisopsDb;
}

export function closeDb(): void {
  if (globalDb.__irisopsDb) {
    globalDb.__irisopsDb.close();
    globalDb.__irisopsDb = undefined;
  }
}

/** Runs a write in an immediate transaction so concurrent writers serialize cleanly. */
export function writeTransaction<T>(fn: (db: Database.Database) => T): T {
  const db = getDb();
  const run = db.transaction(fn);
  return run(db);
}
