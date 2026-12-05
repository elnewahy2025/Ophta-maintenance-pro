#!/usr/bin/env node
/**
 * Keeps this repository on pnpm so package content comes from the machine-wide
 * hard-linked store instead of a fresh npm download into the project.
 *
 * Docker/CI steps that intentionally use npm must set OPTRA_ALLOW_NPM=1.
 */
const userAgent = process.env.npm_config_user_agent ?? "";
const explicitlyAllowed = process.env.OPTRA_ALLOW_NPM === "1";
const invokedWithoutPackageManager = userAgent === "";
const isPnpm = userAgent.startsWith("pnpm/");

if (!isPnpm && !invokedWithoutPackageManager && !explicitlyAllowed) {
  console.error(
    [
      "",
      "Blocked: this project must be installed with pnpm, not npm or yarn.",
      "",
      "  pnpm install",
      "",
      "Package content lives once in the shared store:",
      "  C:\\ProgramData\\agent-shared\\pnpm-store",
      "and is hard-linked into node_modules, so reinstalling does not download",
      "or duplicate packages.",
      "",
      "Docker/CI steps that intentionally use npm can opt out with",
      "  OPTRA_ALLOW_NPM=1",
      ""
    ].join("\n")
  );
  process.exit(1);
}
