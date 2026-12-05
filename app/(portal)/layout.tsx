import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/server/auth";
import { getAppState } from "@/lib/server/state";
import { countUsers } from "@/lib/server/users";
import { StoreProvider } from "@/lib/store";
import { PortalShell } from "@/components/portal-shell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  if (countUsers() === 0) redirect("/setup");
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.user.role !== "Client") redirect("/");
  const state = getAppState(session.user);
  return (
    <StoreProvider initialState={state} user={session.user}>
      <PortalShell>{children}</PortalShell>
    </StoreProvider>
  );
}
