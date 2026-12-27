import { currentAdmin } from "@/lib/auth/admin";
import { adminEventIdSet } from "@/lib/admin/workspace";
import { isSameOrigin } from "@/lib/http/same-origin";
import { deleteR2Object } from "@/lib/r2-upload-url";
import { supabaseRows } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  const rawIds = body && typeof body === "object" && "ids" in body ? (body as { ids?: unknown }).ids : null;
  if (!Array.isArray(rawIds) || !rawIds.length || rawIds.length > 300 || !rawIds.every((id) => typeof id === "string" && uuid.test(id))) {
    return Response.json({ error: "Pilih 1–300 foto yang valid." }, { status: 400 });
  }
  const ids = [...new Set(rawIds as string[])];
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  try {
    const rows = await supabaseRows<{ id: string; event_id: string; original_key: string; thumbnail_key: string; status: string }>(
      `photos?select=id,event_id,original_key,thumbnail_key,status&id=in.(${ids.join(",")})`,
    );
    if (!rows.length) return Response.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    const allowed = await adminEventIdSet(admin.id, [...new Set(rows.map((row) => row.event_id))]);
    if (rows.some((row) => !allowed.has(row.event_id))) return Response.json({ error: "Akses acara ditolak." }, { status: 403 });
    // Idempoten: ID yang sudah berstatus deleted dianggap sukses agar retry setelah gagal jaringan tidak macet.
    const alreadyDeleted = rows.filter((row) => row.status === "deleted").map((row) => row.id);
    const active = rows.filter((row) => row.status !== "deleted");
    if (!active.length) return Response.json({ deleted: alreadyDeleted }, { headers: { "Cache-Control": "no-store" } });
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?id=in.(${active.map((row) => row.id).join(",")})&status=in.(ready,hidden)`, {
      method: "PATCH",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ status: "deleted" }),
      cache: "no-store",
    });
    if (!response.ok) return Response.json({ error: "Gagal menghapus foto." }, { status: 502 });
    const updated: unknown = await response.json().catch(() => null);
    if (!Array.isArray(updated)) return Response.json({ error: "Respons hapus tidak valid." }, { status: 502 });
    // shortcut: hapus objek R2 best-effort setelah status DB berubah; sisa objek yatim dibersihkan kebijakan lifecycle bucket.
    const keys = [...new Set(active.flatMap((row) => [row.original_key, row.thumbnail_key]).filter((value) => value && value.startsWith("events/")))];
    await Promise.allSettled(keys.map((value) => deleteR2Object(value)));
    return Response.json({ deleted: [...updated.map((row) => (row as { id: string }).id), ...alreadyDeleted] }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Hapus foto gagal. Silakan coba lagi." }, { status: 503 });
  }
}
