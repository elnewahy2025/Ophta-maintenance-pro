import fs from "node:fs";
import path from "node:path";
import { exportWorkspace } from "../lib/server/backup";
import { closeDb, DATA_DIR, getDb } from "../lib/server/db";

async function main() {
  const outDir = process.env.IRISOPS_BACKUP_DIR || path.join(DATA_DIR, "backups");
  fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");

  const dbTarget = path.join(outDir, `irisops-${stamp}.db`);
  await getDb().backup(dbTarget);
  fs.chmodSync(dbTarget, 0o600);

  const jsonTarget = path.join(outDir, `irisops-${stamp}.json`);
  fs.writeFileSync(jsonTarget, JSON.stringify(exportWorkspace(), null, 2), { mode: 0o600 });

  console.log(`SQLite backup written to ${dbTarget}`);
  console.log(`JSON export written to ${jsonTarget}`);
  closeDb();
}

main().catch((error) => {
  console.error("Backup failed", error);
  process.exitCode = 1;
});
