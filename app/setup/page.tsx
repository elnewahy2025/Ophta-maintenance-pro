import { redirect } from "next/navigation";
import { countUsers } from "@/lib/server/users";
import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (countUsers() > 0) redirect("/login");
  return <SetupForm />;
}
