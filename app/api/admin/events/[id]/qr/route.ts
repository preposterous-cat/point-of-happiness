import { createHash, randomBytes } from "node:crypto";
import { currentAdmin } from "@/lib/auth/admin";
import { appOrigin, isSameOrigin } from "@/lib/http/same-origin";
import { encryptQrToken } from "@/lib/qr-token";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  try {
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const membership = await fetch(`${url.replace(/\/$/, "")}/rest/v1/event_admins?select=role&event_id=eq.${id}&user_id=eq.${admin.id}&limit=1`, { headers, cache: "no-store" });
    if (!membership.ok) return Response.json({ error: "Gagal memeriksa akses acara." }, { status: 502 });
    const memberships: unknown = await membership.json().catch(() => null);
    if (!Array.isArray(memberships)) return Response.json({ error: "Respons akses acara tidak valid." }, { status: 502 });
    if (!memberships.some((item) => item && typeof item === "object" && "role" in item && item.role === "owner")) return Response.json({ error: "Hanya pemilik acara yang dapat merotasi QR." }, { status: 403 });
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    const update = await fetch(`${url.replace(/\/$/, "")}/rest/v1/events?id=eq.${id}&select=id`, { method: "PATCH", headers: { ...headers, Prefer: "return=representation" }, body: JSON.stringify({ qr_token_hash: hash, qr_token_encrypted: encryptQrToken(token) }), cache: "no-store" });
    if (!update.ok) return Response.json({ error: "Gagal memperbarui QR acara." }, { status: 502 });
    const rows: unknown = await update.json().catch(() => null);
    if (!Array.isArray(rows)) return Response.json({ error: "Respons pembaruan QR tidak valid." }, { status: 502 });
    if (!rows.length) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
    return Response.json({ token, origin: appOrigin(request) }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch {
    return Response.json({ error: "Layanan acara tidak tersedia." }, { status: 503 });
  }
}
