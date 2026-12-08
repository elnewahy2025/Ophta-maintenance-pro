import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const demoDb = path.join(here, "data", "demo.db");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.IRISOPS_STANDALONE === "1" ? "standalone" : undefined,
  // Includes the pre-seeded demo database in serverless deployments (Vercel).
  outputFileTracingIncludes: fs.existsSync(demoDb) ? { "/*": ["./data/demo.db"] } : undefined,
  // Lets the dev server hydrate when opened as 127.0.0.1 (a separate cookie jar
  // from localhost, handy for viewing the staff and client apps side by side).
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    root: here
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb"
    }
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" }
        ]
      }
    ];
  }
};

export default nextConfig;
