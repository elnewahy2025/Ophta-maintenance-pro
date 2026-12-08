import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Vercel functions only get a writable /tmp directory, so the demo workspace is
// generated at build time and copied into place on first use. This keeps the
// public demo deployable without a database server; real deployments should use
// the Docker image with a persistent volume instead.
const dataDir = path.join(process.cwd(), "data", "vercel-demo");
const demoDb = path.join(process.cwd(), "data", "demo.db");
const demoPassword = process.env.IRISOPS_DEMO_PASSWORD || "Optra-Demo-2026x";

fs.rmSync(dataDir, { recursive: true, force: true });

const seed = spawnSync(
  process.execPath,
  ["--import", "tsx", "scripts/db-seed.ts", "--reset", "--demo-users"],
  {
    stdio: "inherit",
    env: { ...process.env, IRISOPS_DATA_DIR: dataDir, IRISOPS_DEMO_PASSWORD: demoPassword }
  }
);

if (seed.status !== 0) {
  process.exit(seed.status ?? 1);
}

fs.mkdirSync(path.dirname(demoDb), { recursive: true });
fs.copyFileSync(path.join(dataDir, "irisops.db"), demoDb);
fs.rmSync(dataDir, { recursive: true, force: true });

console.log(`Prepared demo database at ${demoDb}`);
