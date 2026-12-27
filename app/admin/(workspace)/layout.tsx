import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAdminWorkspace } from "@/lib/admin/workspace";
import { AdminShell } from "./admin-shell";
import { resolveEvents } from "./workspace-data";

export const instant = false;

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const resolved = resolveEvents(events, today);
  return (
    <AdminShell adminEmail={admin.email ?? "Admin"} events={resolved.events} today={today} isDemo={resolved.isDemo}>
      {children}
    </AdminShell>
  );
}
