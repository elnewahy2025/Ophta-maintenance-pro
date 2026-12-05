import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { getSessionFromCookies } from "@/lib/server/auth";
import { getAppState } from "@/lib/server/state";
import { countUsers } from "@/lib/server/users";
import { StoreProvider } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  if (countUsers() === 0) redirect("/setup");
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.user.role === "Client") redirect("/portal");
  const state = getAppState(session.user);

  return (
    <StoreProvider initialState={state} user={session.user}>
      <Shell>{children}</Shell>
    </StoreProvider>
  );
}
