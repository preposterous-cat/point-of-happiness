import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const { slug, accessToken, name } = body as Record<string, unknown>;
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || typeof accessToken !== "string" || accessToken.length < 1 || accessToken.length > 256 || typeof name !== "string" || name.trim().length < 1 || name.trim().length > 100) return Response.json({ error: "Isi nama dengan benar." }, { status: 400 });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  const sessionToken = randomBytes(32).toString("base64url");
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/start_guest_session`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ event_slug: slug, access_token: accessToken, guest_name: name.trim(), session_hash: createHash("sha256").update(sessionToken).digest("hex") }), cache: "no-store" });
    if (!response.ok) {
      const error = await response.json().catch(() => null) as { code?: string } | null;
      if (response.status >= 500) return Response.json({ error: "Layanan sedang tidak tersedia." }, { status: 503 });
      if (error?.code === "23514") return Response.json({ error: "Batas jumlah tamu acara sudah tercapai." }, { status: 409 });
      if (error?.code === "22023") return Response.json({ error: "Masa upload acara sudah berakhir." }, { status: 410 });
      return Response.json({ error: "Tautan acara tidak valid." }, { status: 403 });
    }
    const cookieStore = await cookies();
    cookieStore.set(`guest_session_${slug}`, sessionToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Layanan sedang tidak tersedia." }, { status: 503 }); }
}
