import { redirect } from "next/navigation";
import { getAdminWorkspace } from "@/lib/admin/workspace";
import { CalendarBoard } from "./calendar-board";
import { resolveEvents } from "./workspace-data";

export const instant = false;

export default async function AdminHomePage() {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const resolved = resolveEvents(events, today);
  return <CalendarBoard events={resolved.events} isDemo={resolved.isDemo} today={today} />;
}
