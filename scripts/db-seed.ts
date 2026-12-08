import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Role } from "../lib/types";
import { appendAudit } from "../lib/server/audit";
import { closeDb, DATA_DIR } from "../lib/server/db";
import { hashPassword } from "../lib/server/password";
import { isOperationalDataEmpty, seedOperationalData } from "../lib/server/seed";
import { ensureOrganizationSettings } from "../lib/server/settings";
import { countUsers, findUserByEmail, insertUser } from "../lib/server/users";

type DemoAccount = {
  name: string;
  email: string;
  role: Role;
  teamMemberId: string | null;
  clientId?: string | null;
};

const DEMO_ACCOUNTS: DemoAccount[] = [
  { name: "Workspace Administrator", email: "admin@optra.local", role: "Admin", teamMemberId: null },
  { name: "Layla Haddad", email: "manager@optra.local", role: "Manager", teamMemberId: "TM-01" },
  { name: "Omar Farouk", email: "tech@optra.local", role: "Technician", teamMemberId: "TM-02" },
  { name: "Operations Viewer", email: "viewer@optra.local", role: "Viewer", teamMemberId: null },
  { name: "ClearView Portal User", email: "client@optra.local", role: "Client", teamMemberId: null, clientId: "cl-acme" }
];

function argValue(name: string, fallback: string): string {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(20);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

async function main() {
  const reset = process.argv.includes("--reset");
  const includeDemoUsers = !process.argv.includes("--no-demo-users");
  const organization = argValue("--organization", "Optra Maintenance Services");

  ensureOrganizationSettings({ organization });

  if (reset || isOperationalDataEmpty()) {
    seedOperationalData({ reset, includeAudit: true });
    console.log(reset ? "Operational data reset to the sample dataset." : "Sample operational data loaded.");
  } else {
    console.log("Operational data already present. Pass --reset to replace it with the sample dataset.");
  }

  if (countUsers() > 0) {
    console.log("User accounts already exist; demo accounts were not created.");
    closeDb();
    return;
  }

  if (!includeDemoUsers) {
    console.log("No users exist. Create the first administrator through /setup or the --demo-users flag.");
    closeDb();
    return;
  }

  const sharedPassword = process.env.IRISOPS_DEMO_PASSWORD;
  const credentials: string[] = [
    "# Optra Maintenance demo credentials",
    `# Generated ${new Date().toISOString()}`,
    "# Delete this file after signing in and changing every password.",
    ""
  ];

  for (const account of DEMO_ACCOUNTS) {
    if (findUserByEmail(account.email)) continue;
    const password = sharedPassword ?? generatePassword();
    const passwordHash = await hashPassword(password);
    const id = insertUser({
      name: account.name,
      email: account.email,
      role: account.role,
      passwordHash,
      teamMemberId: account.teamMemberId,
      clientId: account.clientId ?? null
    });
    appendAudit({
      actor: "System",
      actorUserId: id,
      action: "Created demo user",
      target: id,
      detail: `${account.email} · ${account.role}`,
      type: "create"
    });
    credentials.push(`${account.role.padEnd(10)} ${account.email.padEnd(26)} ${password}`);
  }

  const credentialsPath = path.join(DATA_DIR, "demo-credentials.txt");
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(credentialsPath, `${credentials.join("\n")}\n`, { mode: 0o600 });
  console.log(`Created ${DEMO_ACCOUNTS.length} demo accounts.`);
  console.log(`Credentials written to ${credentialsPath} (keep this file private).`);
  closeDb();
}

main().catch((error) => {
  console.error("Seed failed", error);
  process.exitCode = 1;
});
