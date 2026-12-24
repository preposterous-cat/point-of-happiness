import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";
import { logoutAdmin } from "@/lib/auth/admin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const contentType = request.headers.get("content-type") ?? "";
  const body: unknown = contentType.includes("application/json")
    ? await request.json().catch(() => null)
    : contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")
      ? Object.fromEntries((await request.formData().catch(() => new FormData())).entries())
      : null;
  if (!body || typeof body !== "object" || !("email" in body) || !("password" in body)) {
    return Response.json({ error: "Email dan password wajib diisi." }, { status: 400 });
  }
  const { email, password } = body as { email: unknown; password: unknown };
  if (typeof email !== "string" || !email.trim() || email.length > 320 || typeof password !== "string" || !password || password.length > 256) {
    return Response.json({ error: "Email atau password tidak valid." }, { status: 400 });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  let response: Response;
  try {
    response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
    cache: "no-store",
    });
  } catch {
    return Response.json({ error: "Layanan login tidak tersedia." }, { status: 503 });
  }
  if (!response.ok) return Response.json({ error: response.status >= 500 || response.status === 429 ? "Layanan login sedang sibuk." : "Email atau password salah." }, { status: response.status >= 500 || response.status === 429 ? 503 : 401 });
  const session = await response.json().catch(() => null) as { access_token?: unknown; expires_in?: unknown; user?: { id?: unknown; email?: unknown } } | null;
  if (!session || typeof session.access_token !== "string" || !session.access_token || typeof session.user?.id !== "string" || !session.user.id) return Response.json({ error: "Sesi login tidak valid." }, { status: 502 });
  const maxAge = typeof session.expires_in === "number" && Number.isFinite(session.expires_in) && session.expires_in > 0 ? Math.min(Math.floor(session.expires_in), 60 * 60 * 8) : 3600;
  const cookieStore = await cookies();
  cookieStore.set("poh_admin", session.access_token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge,
  });
  return Response.json({ email: typeof session.user.email === "string" ? session.user.email : undefined }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  await logoutAdmin((await cookies()).get("poh_admin")?.value);
  return new Response(null, { status: 204 });
}
