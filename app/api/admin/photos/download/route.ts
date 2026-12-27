import { currentAdmin } from "@/lib/auth/admin";
import { adminEventIdSet } from "@/lib/admin/workspace";
import { isSameOrigin } from "@/lib/http/same-origin";
import { getR2Object } from "@/lib/r2-get-object";
import { supabaseRows } from "@/lib/supabase/server";
import { createZipStream } from "@/lib/zip";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  const rawIds = body && typeof body === "object" && "ids" in body ? (body as { ids?: unknown }).ids : null;
  if (!Array.isArray(rawIds) || !rawIds.length || rawIds.length > 100 || !rawIds.every((id) => typeof id === "string" && uuid.test(id))) {
    return Response.json({ error: "Pilih 1–100 foto yang valid." }, { status: 400 });
  }
  const ids = [...new Set(rawIds as string[])];
  try {
    const rows = await supabaseRows<{ id: string; event_id: string; original_key: string; thumbnail_key: string; guests: { name: string } | null }>(
      `photos?select=id,event_id,original_key,thumbnail_key,guests(name)&id=in.(${ids.join(",")})&status=in.(ready,hidden)`,
    );
    if (!rows.length) return Response.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    if (rows.length !== ids.length) return Response.json({ error: "Sebagian foto sudah tidak tersedia. Muat ulang galeri lalu coba lagi." }, { status: 409 });
    const allowed = await adminEventIdSet(admin.id, [...new Set(rows.map((row) => row.event_id))]);
    if (rows.some((row) => !allowed.has(row.event_id))) return Response.json({ error: "Akses acara ditolak." }, { status: 403 });
    const files = rows.map((row, index) => {
      const key = row.original_key || row.thumbnail_key;
      const ext = key.split(".").pop()?.toLowerCase() ?? "jpg";
      const safeGuest = (row.guests?.name ?? "tamu").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().slice(0, 40) || "tamu";
      return { key, name: `${String(index + 1).padStart(3, "0")}-${safeGuest}.${ext}`, ext, hasOriginal: Boolean(row.original_key) };
    });
    if (files.length === 1) {
      const [file] = files;
      const object = await getR2Object(file.key);
      if (!object) return Response.json({ error: "Foto tidak dapat dimuat." }, { status: 502 });
      return new Response(new Uint8Array(object.data), {
        headers: {
          "Content-Type": object.contentType,
          "Content-Length": String(object.data.length),
          "Content-Disposition": `attachment; filename="foto-${rows[0].id.slice(0, 8)}.${object.ext}"`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    async function* entries() {
      for (const file of files) {
        const object = await getR2Object(file.key);
        if (!object) throw new Error("Foto tidak dapat dimuat.");
        yield { name: file.name, data: object.data };
      }
    }
    return new Response(createZipStream(entries()), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="foto-acara-${Date.now()}.zip"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ error: "Unduhan gagal disiapkan. Silakan coba lagi." }, { status: 503 });
  }
}
