import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Hosted demos (Vercel functions, Render free services) start with a writable
// but disposable filesystem. The seeded workspace is therefore generated at
// build time and copied into the runtime data directory on first use, so a
// restart comes back with a ready demo instead of an empty setup screen.
// Real deployments should use a persistent volume instead of the demo seed.
const dataDir = path.join(process.cwd(), "data", "demo-build");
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
