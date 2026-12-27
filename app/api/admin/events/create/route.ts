import { createHash, randomBytes } from "node:crypto";
import { currentAdmin } from "@/lib/auth/admin";
import { appOrigin, isSameOrigin } from "@/lib/http/same-origin";
import { encryptQrToken } from "@/lib/qr-token";

function slugify(name: string) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return slug || "acara";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Data acara tidak valid." }, { status: 400 });
  const { name, event_date, start_time, end_time, location, category, category_other } = body as Record<string, unknown>;
  const parsedDate = typeof event_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event_date) ? new Date(`${event_date}T00:00:00Z`) : null;
  if (typeof name !== "string" || name.trim().length < 1 || name.trim().length > 120 || !parsedDate || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== event_date) {
    return Response.json({ error: "Isi nama dan tanggal acara yang valid." }, { status: 400 });
  }
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
  const hasStart = start_time != null && start_time !== "";
  const hasEnd = end_time != null && end_time !== "";
  if ((hasStart && (typeof start_time !== "string" || !timeRe.test(start_time))) || (hasEnd && (typeof end_time !== "string" || !timeRe.test(end_time)))) {
    return Response.json({ error: "Format jam tidak valid." }, { status: 400 });
  }
  if (!hasStart || !hasEnd) return Response.json({ error: "Isi jam mulai dan jam selesai." }, { status: 400 });
  const parsedStart = start_time as string;
  const parsedEnd = end_time as string;
  {
    const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
    const startMinutes = minutes(parsedStart);
    const endMinutes = minutes(parsedEnd);
    if (endMinutes <= startMinutes) return Response.json({ error: "Jam selesai harus setelah jam mulai." }, { status: 400 });
    // Grid kalender menampilkan 08.00-20.00 dengan blok per jam, jadi jam di luar itu tidak bisa dipetakan.
    if (startMinutes < 8 * 60 || endMinutes > 20 * 60) return Response.json({ error: "Jam acara harus di antara 08:00 dan 20:00." }, { status: 400 });
    if (endMinutes - startMinutes < 60) return Response.json({ error: "Durasi acara minimal 1 jam." }, { status: 400 });
  }
  const parsedLocation = typeof location === "string" && location.trim() ? location.trim().slice(0, 200) : null;
  const parsedCategory = category === "Akad" || category === "Resepsi" ? category : "Lainnya" as const;
  const parsedCategoryOther = typeof category_other === "string" && category_other.trim() ? category_other.trim().slice(0, 40) : null;
  if (parsedCategory === "Lainnya" && !parsedCategoryOther) return Response.json({ error: "Tuliskan nama kategori lainnya." }, { status: 400 });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  const baseSlug = slugify(name.trim());
  const initialToken = randomBytes(32).toString("base64url");
  const qrTokenHash = createHash("sha256").update(initialToken).digest("hex");
  let encryptedToken: string;
  try { encryptedToken = encryptQrToken(initialToken); } catch { return Response.json({ error: "Kunci enkripsi QR belum dikonfigurasi dengan benar." }, { status: 500 }); }
  try {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
      const slug = `${baseSlug.slice(0, 80 - suffix.length).replace(/-+$/, "")}${suffix}`;
      const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/create_event_for_admin`, {
        method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          event_name: name.trim(), event_slug: slug, event_date_value: event_date, qr_hash: qrTokenHash, qr_token_encrypted: encryptedToken, admin_user_id: admin.id,
          event_start_time: parsedStart, event_end_time: parsedEnd, event_location: parsedLocation, event_category: parsedCategory, event_category_other: parsedCategory === "Lainnya" ? parsedCategoryOther : null,
        }), cache: "no-store",
      });
      if (!response.ok) {
        const errorBody: unknown = await response.json().catch(() => null);
        const code = errorBody && typeof errorBody === "object" && "code" in errorBody ? errorBody.code : undefined;
        if (code === "23505") continue;
        return Response.json({ error: "Gagal membuat acara." }, { status: 502 });
      }
      const result: unknown = await response.json().catch(() => null);
      if (!result || typeof result !== "object" || !("id" in result) || typeof result.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.id)) return Response.json({ error: "Acara dibuat tetapi respons tidak valid. Muat ulang daftar acara." }, { status: 502 });
      return Response.json({ id: result.id, slug, token: initialToken, origin: appOrigin(request) }, { status: 201, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    }
    return Response.json({ error: "Tidak dapat membuat URL acara yang unik." }, { status: 409 });
  } catch {
    return Response.json({ error: "Layanan acara tidak tersedia." }, { status: 503 });
  }
}
