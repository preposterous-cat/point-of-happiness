import { currentAdmin } from "@/lib/auth/admin";
import { appOrigin, isSameOrigin } from "@/lib/http/same-origin";
import { supabaseRows } from "@/lib/supabase/server";
import { decryptQrToken } from "@/lib/qr-token";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  try {
    const memberships = await supabaseRows<{ role: string }>(`event_admins?select=role&event_id=eq.${id}&user_id=eq.${admin.id}&limit=1`);
    if (!memberships.length) return Response.json({ error: "Akses acara ditolak." }, { status: 403 });
    const events = await supabaseRows<{ slug: string; qr_token_encrypted: string | null }>(`events?select=slug,qr_token_encrypted&id=eq.${id}&limit=1`);
    if (!events[0]) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
    if (!events[0].qr_token_encrypted) return Response.json({ error: "QR aktif belum tersedia. Pemilik acara perlu mengganti QR sekali." }, { status: 409 });
    const token = decryptQrToken(events[0].qr_token_encrypted);
    return Response.json({ slug: events[0].slug, token, origin: appOrigin(request) }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch {
    return Response.json({ error: "QR aktif tidak dapat dimuat." }, { status: 503 });
  }
}
