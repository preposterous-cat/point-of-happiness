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
  const { name, event_date } = body as Record<string, unknown>;
  const parsedDate = typeof event_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event_date) ? new Date(`${event_date}T00:00:00Z`) : null;
  if (typeof name !== "string" || name.trim().length < 1 || name.trim().length > 120 || !parsedDate || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== event_date) {
    return Response.json({ error: "Isi nama dan tanggal acara yang valid." }, { status: 400 });
  }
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
        body: JSON.stringify({ event_name: name.trim(), event_slug: slug, event_date_value: event_date, qr_hash: qrTokenHash, qr_token_encrypted: encryptedToken, admin_user_id: admin.id }), cache: "no-store",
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
