import { currentAdmin } from "@/lib/auth/admin";

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/event_admins?select=role,events(id,slug,name,event_date)&user_id=eq.${admin.id}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store",
    });
    if (!response.ok) return Response.json({ error: "Gagal memuat acara." }, { status: 502 });
    const rows: unknown = await response.json().catch(() => null);
    if (!Array.isArray(rows)) return Response.json({ error: "Respons acara tidak valid." }, { status: 502 });
    return Response.json(rows, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Layanan acara tidak tersedia." }, { status: 503 });
  }
}
