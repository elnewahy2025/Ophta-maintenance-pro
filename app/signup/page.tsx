import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/server/auth";
import { countUsers } from "@/lib/server/users";
import { SignupForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  if (countUsers() === 0) redirect("/setup");
  const session = await getSessionFromCookies();
  if (session) redirect(session.user.role === "Client" ? "/portal" : "/");
  return <SignupForm />;
}
