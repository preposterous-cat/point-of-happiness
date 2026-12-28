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
    const active = rows.filter((row) => row.status === "ready" || row.status === "hidden");
    const ignored = rows.filter((row) => row.status !== "deleted" && row.status !== "ready" && row.status !== "hidden");
    if (!active.length) return Response.json({ deleted: alreadyDeleted, skipped: ignored.map((row) => row.id) }, { headers: { "Cache-Control": "no-store" } });
    const results = await Promise.all(active.map(async (row) => {
      try {
        const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/admin_delete_photo_release_quota`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ photo_id: row.id }), cache: "no-store" });
        return { row, result: response.ok ? await response.json().catch(() => null) as { changed?: boolean; original_path?: string; thumbnail_path?: string } | null : null };
      } catch { return { row, result: null }; }
    }));
    const keys = [...new Set(results.flatMap(({ result }) => [result?.original_path, result?.thumbnail_path]).filter((value): value is string => Boolean(value?.startsWith("events/"))))];
    await Promise.allSettled(keys.map((value) => deleteR2Object(value)));
    const deleted = results.filter(({ result }) => result?.changed).map(({ row }) => row.id);
    if (results.some(({ result }) => result === null)) return Response.json({ error: "Sebagian foto gagal dihapus.", deleted: [...deleted, ...alreadyDeleted], skipped: ignored.map((row) => row.id) }, { status: 502 });
    return Response.json({ deleted: [...deleted, ...alreadyDeleted], skipped: ignored.map((row) => row.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Hapus foto gagal. Silakan coba lagi." }, { status: 503 });
  }
}
