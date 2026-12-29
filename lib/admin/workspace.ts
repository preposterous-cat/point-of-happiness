import "server-only";
import { cache } from "react";
import { currentAdmin } from "@/lib/auth/admin";
import { supabaseCount, supabaseRows } from "@/lib/supabase/server";
import { r2PublicUrl } from "@/lib/r2-upload-url";
import { toWorkspaceEvent, todayInJakarta, type EventCategory, type EventRole, type RawEventRow, type WorkspaceEvent } from "@/app/admin/(workspace)/workspace-data";

type MembershipRow = {
  role: EventRole;
  events: {
    id: string;
    slug: string;
    name: string;
    event_date: string;
    max_photos: number;
    max_guests: number;
    default_guest_quota: number;
    upload_days_after: number;
    gallery_days_after: number;
    retention_days_after_gallery: number;
    drive_sync_enabled: boolean;
    start_time: string | null;
    end_time: string | null;
    location: string | null;
    category: EventCategory | null;
    category_other: string | null;
  } | null;
};

export const getAdminWorkspace = cache(async () => {
  const admin = await currentAdmin();
  if (!admin) return { admin: null, events: [] as WorkspaceEvent[], today: todayInJakarta() };

  const selectFor = (extra: string) =>
    `event_admins?select=role,events(id,slug,name,event_date,max_photos,max_guests,default_guest_quota,upload_days_after,gallery_days_after,retention_days_after_gallery,drive_sync_enabled${extra})&user_id=eq.${admin.id}&order=created_at.desc`;
  const memberships = await supabaseRows<MembershipRow>(selectFor(",start_time,end_time,location,category,category_other")).catch(async () => {
    // shortcut: drop the detail columns until migration 0012_event_details.sql is applied to the live database.
    const base = await supabaseRows<Omit<MembershipRow, "events"> & { events: Omit<NonNullable<MembershipRow["events"]>, "start_time" | "end_time" | "location" | "category" | "category_other"> | null }>(selectFor(""));
    return base.map((row) => ({
      role: row.role,
      events: row.events ? { ...row.events, start_time: null, end_time: null, location: null, category: null, category_other: null } : null,
    }));
  });
  const rows: RawEventRow[] = memberships.flatMap(({ role, events }) =>
    events ? [{ ...events, role }] : [],
  );

  const events = await Promise.all(
    rows.map(async (row) => {
      const [guestCount, photoCount] = await Promise.all([
        supabaseCount(`guests?select=id&event_id=eq.${row.id}&merged_into=is.null`).catch(() => 0),
        supabaseCount(`photos?select=id&event_id=eq.${row.id}&status=eq.ready`).catch(() => 0),
      ]);
      return toWorkspaceEvent(row, guestCount, photoCount);
    }),
  );
  events.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  return { admin, events, today: todayInJakarta() };
});

export type GuestRow = {
  id: string;
  name: string;
  eventId: string;
  eventName: string;
  quota: number;
  photoCount: number;
  createdAt: string;
};

export const getAdminGuests = cache(async (events: WorkspaceEvent[]) => {
  if (!events.length) return { guests: [] as GuestRow[], error: false };
  const ids = events.map((event) => event.id).join(",");
  try {
    type GuestDbRow = { id: string; name: string; event_id: string; quota_override: number | null; created_at: string; photos: Array<{ count: number }> };
    const rows: GuestDbRow[] = [];
    const pageSize = 200;
    let cursor: { createdAt: string; id: string } | undefined;
    for (;;) {
      const filter = cursor
        ? `&or=(created_at.lt.${encodeURIComponent(cursor.createdAt)},and(created_at.eq.${encodeURIComponent(cursor.createdAt)},id.lt.${encodeURIComponent(cursor.id)}))`
        : "";
      const page = await supabaseRows<GuestDbRow>(
        `guests?select=id,name,event_id,quota_override,created_at,photos(count)&event_id=in.(${ids})&merged_into=is.null&photos.status=in.(ready,hidden)&order=created_at.desc,id.desc&limit=${pageSize}${filter}`,
      );
      rows.push(...page);
      const last = page[page.length - 1];
      if (page.length < pageSize || !last) break;
      cursor = { createdAt: last.created_at, id: last.id };
    }
    return {
      guests: rows.map((row) => {
        const event = events.find((item) => item.id === row.event_id);
        return {
          id: row.id,
          name: row.name,
          eventId: row.event_id,
          eventName: event?.name ?? "Acara",
          quota: row.quota_override ?? event?.defaultGuestQuota ?? 50,
          photoCount: row.photos?.[0]?.count ?? 0,
          createdAt: row.created_at,
        };
      }),
      error: false,
    };
  } catch {
    return { guests: [] as GuestRow[], error: true };
  }
});

export type GalleryPhoto = { id: string; eventId: string; guestId: string | null; guest: string; url: string; createdAt: string; sharpnessScore: number | null; brightnessScore: number | null };

export async function isEventAdmin(adminId: string, eventId: string) {
  const rows = await supabaseRows<{ role: string }>(`event_admins?select=role&event_id=eq.${eventId}&user_id=eq.${adminId}&limit=1`);
  return rows.length > 0;
}

export async function adminEventIdSet(adminId: string, eventIds: string[]) {
  if (!eventIds.length) return new Set<string>();
  const rows = await supabaseRows<{ event_id: string }>(`event_admins?select=event_id&user_id=eq.${adminId}&event_id=in.(${eventIds.join(",")})`);
  return new Set(rows.map((row) => row.event_id));
}

export async function getAdminEventPhotos(eventId: string, cursor?: { before: string; beforeId: string }): Promise<{ photos: GalleryPhoto[]; hasMore: boolean; next: { before: string; beforeId: string } | null; total: number | null; error: boolean }> {
  const pageSize = 60;
  try {
    const filter = cursor ? `&or=(created_at.lt.${encodeURIComponent(cursor.before)},and(created_at.eq.${encodeURIComponent(cursor.before)},id.lt.${encodeURIComponent(cursor.beforeId)}))` : "";
    const rows = await supabaseRows<{ id: string; event_id: string; guest_id: string | null; original_key: string; thumbnail_key: string; created_at: string; sharpness_score: number | null; brightness_score: number | null; guests: { name: string } | null }>(
      `photos?select=id,event_id,guest_id,original_key,thumbnail_key,created_at,sharpness_score,brightness_score,guests(name)&event_id=eq.${eventId}&status=in.(ready,hidden)&order=created_at.desc,id.desc&limit=${pageSize + 1}${filter}`,
    );
    const page = rows.slice(0, pageSize);
    const last = page[page.length - 1];
    const total = cursor ? null : await supabaseCount(`photos?select=id&event_id=eq.${eventId}&status=in.(ready,hidden)`).catch(() => null);
    return {
      photos: page.map((row) => ({
        id: row.id,
        eventId: row.event_id,
        guestId: row.guest_id,
        guest: row.guests?.name ?? "Tamu",
        url: r2PublicUrl(row.original_key || row.thumbnail_key),
        createdAt: row.created_at,
        sharpnessScore: row.sharpness_score,
        brightnessScore: row.brightness_score,
      })),
      hasMore: rows.length > pageSize,
      next: rows.length > pageSize && last ? { before: last.created_at, beforeId: last.id } : null,
      total,
      error: false,
    };
  } catch {
    return { photos: [], hasMore: false, next: null, total: null, error: true };
  }
}

export async function getAdminEventPhotoTotal(eventId: string): Promise<number | null> {
  return supabaseCount(`photos?select=id&event_id=eq.${eventId}&status=in.(ready,hidden)`).catch(() => null);
}

export async function getAdminEventGuestSummary(eventId: string): Promise<Array<{ id: string; name: string; count: number }>> {
  const rows = await supabaseRows<{ id: string; name: string; photos: Array<{ count: number }> | null }>(
    `guests?select=id,name,photos(count)&event_id=eq.${eventId}&merged_into=is.null&photos.status=in.(ready,hidden)&order=created_at.desc&limit=1000`,
  );
  return rows.map((row) => ({ id: row.id, name: row.name, count: row.photos?.[0]?.count ?? 0 })).filter((row) => row.count > 0);
}

export async function getAdminEventPhotoGroups(eventId: string): Promise<Array<{ guestKey: string; guest: string; ids: string[] }>> {
  const groups = new Map<string, { guestKey: string; guest: string; ids: string[] }>();
  let cursor: { before: string; beforeId: string } | undefined;
  for (;;) {
    const filter = cursor ? `&or=(created_at.lt.${encodeURIComponent(cursor.before)},and(created_at.eq.${encodeURIComponent(cursor.before)},id.lt.${encodeURIComponent(cursor.beforeId)}))` : "";
    const rows = await supabaseRows<{ id: string; guest_id: string | null; created_at: string; guests: { name: string } | null }>(
      `photos?select=id,guest_id,created_at,guests(name)&event_id=eq.${eventId}&status=in.(ready,hidden)&order=created_at.desc,id.desc&limit=1000${filter}`,
    );
    for (const row of rows) {
      const guest = row.guests?.name ?? "Tamu";
      const guestKey = row.guest_id ?? `name:${guest}`;
      const group = groups.get(guestKey);
      if (group) group.ids.push(row.id);
      else groups.set(guestKey, { guestKey, guest, ids: [row.id] });
    }
    const last = rows[rows.length - 1];
    if (rows.length < 1000 || !last) return [...groups.values()];
    cursor = { before: last.created_at, beforeId: last.id };
  }
}
