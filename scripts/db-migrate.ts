import { closeDb, DATA_DIR, getDb } from "../lib/server/db";

function main() {
  const db = getDb();
  const applied = db
    .prepare("SELECT id, applied_at FROM schema_migrations ORDER BY id")
    .all() as { id: string; applied_at: string }[];
  console.log(`Database ready at ${DATA_DIR}`);
  if (applied.length === 0) {
    console.log("No migrations have been applied.");
  } else {
    console.log(`${applied.length} migration(s) applied:`);
    for (const row of applied) console.log(`  ${row.id}  ${row.applied_at}`);
  }
  db.pragma("wal_checkpoint(TRUNCATE)");
  closeDb();
}

main();
