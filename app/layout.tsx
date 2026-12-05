import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSessionFromCookies } from "@/lib/server/auth";
import { getPreferences } from "@/lib/server/users";

export const metadata: Metadata = {
  title: "Optra Maintenance — Equipment Service Management",
  description:
    "Enterprise maintenance, compliance, and asset lifecycle management for equipment service companies and their customers.",
  applicationName: "Optra Maintenance",
  authors: [{ name: "Optra Maintenance" }]
};

export const viewport: Viewport = {
  themeColor: "#0E7C86",
  width: "device-width",
  initialScale: 1
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let theme: "light" | "dark" = "light";
  let compact = false;
  try {
    const session = await getSessionFromCookies();
    if (session) {
      const preferences = getPreferences(session.user.id);
      theme = preferences.theme;
      compact = preferences.compact;
    }
  } catch {
    // The login and setup screens still render if preference lookup is unavailable.
  }

  return (
    <html lang="en" className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <body className={compact ? "compact" : undefined}>
        {children}
      </body>
    </html>
  );
}
