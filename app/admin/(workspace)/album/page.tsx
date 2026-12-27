import { redirect } from "next/navigation";
import { getAdminWorkspace } from "@/lib/admin/workspace";
import { resolveEvents } from "../workspace-data";
import { AlbumGallery } from "./album-gallery";

export const instant = false;

export default async function AlbumPage({ searchParams }: { searchParams: Promise<{ event?: string | string[] }> }) {
  const { admin, events, today } = await getAdminWorkspace();
  if (!admin) redirect("/admin/login");
  const params = await searchParams;
  const selectedEventId = typeof params.event === "string" ? params.event : undefined;
  const resolved = resolveEvents(events, today);
  return <AlbumGallery key={selectedEventId ?? "default"} events={resolved.events} isDemo={resolved.isDemo} selectedEventId={selectedEventId} />;
}
