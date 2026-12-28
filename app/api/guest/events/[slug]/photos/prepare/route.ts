import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";
import { createR2UploadUrl } from "@/lib/r2-upload-url";

const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const { slug } = await params;
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  const data = await request.json().catch(() => null) as { id?: string; type?: string; size?: number; thumbnailType?: string; thumbnailSize?: number } | null;
  if (!token) return Response.json({ error: "Sesi tamu berakhir. Buka kembali tautan QR." }, { status: 401 });
  if (!data || !data.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id) || !data.type || !Object.hasOwn(allowedTypes, data.type) || !Number.isSafeInteger(data.size) || data.size! < 1 || data.size! > 10 * 1024 * 1024 || data.thumbnailType !== "image/jpeg" || !Number.isSafeInteger(data.thumbnailSize) || data.thumbnailSize! < 1 || data.thumbnailSize! > 2 * 1024 * 1024) return Response.json({ error: "Data foto tidak valid." }, { status: 400 });
  const url = process.env.SUPABASE_URL, serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return Response.json({ error: "Layanan upload belum tersedia." }, { status: 503 });
  const sessionHash = createHash("sha256").update(token).digest("hex");
  let reservationId: string | null = null;
  try {
    const sessionResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/guest_sessions?select=event_id,guest_id&token_hash=eq.${sessionHash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, cache: "no-store" });
    if (!sessionResponse.ok) return Response.json({ error: "Layanan upload sedang tidak tersedia." }, { status: 503 });
    const sessions: unknown = await sessionResponse.json().catch(() => null);
    const session = Array.isArray(sessions) ? sessions[0] as { event_id?: string; guest_id?: string } | undefined : undefined;
    if (!session?.event_id || !session.guest_id) return Response.json({ error: "Sesi tamu berakhir. Buka kembali tautan QR." }, { status: 401 });
    const eventResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/events?select=id&slug=eq.${encodeURIComponent(slug)}&id=eq.${session.event_id}&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, cache: "no-store" });
    if (!eventResponse.ok) return Response.json({ error: "Layanan acara sedang tidak tersedia." }, { status: 503 });
    const events: unknown = await eventResponse.json().catch(() => null);
    if (!Array.isArray(events) || events.length !== 1) return Response.json({ error: "Sesi tidak sesuai dengan acara." }, { status: 403 });
    const id = data.id;
    const objectKey = `events/${session.event_id}/${id}.${allowedTypes[data.type]}`;
    const thumbnailKey = `events/${session.event_id}/${id}.thumb.jpg`;
    const reservation = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/reserve_guest_photo`, { method: "POST", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ session_hash: sessionHash, photo_id: id, original_path: objectKey, thumbnail_path: thumbnailKey }), cache: "no-store" });
    if (!reservation.ok) {
      const error = await reservation.json().catch(() => null) as { code?: string } | null;
      if (reservation.status >= 500) return Response.json({ error: "Layanan upload sedang tidak tersedia." }, { status: 503 });
      return Response.json({ error: error?.code === "23514" ? "Kuota foto acara atau tamu sudah tercapai." : error?.code === "22023" ? "Masa upload acara sudah berakhir." : error?.code === "23505" ? "ID foto sudah digunakan. Coba pilih foto lagi." : "Sesi tamu tidak valid." }, { status: error?.code === "23514" ? 409 : error?.code === "22023" ? 410 : error?.code === "23505" ? 409 : 401 });
    }
    reservationId = id;
    const reservationData = await reservation.json().catch(() => null) as { remaining?: number; status?: string; original_path?: string; thumbnail_path?: string } | null;
    if (reservationData?.status === "ready") {
      if (reservationData.original_path !== objectKey || reservationData.thumbnail_path !== thumbnailKey) return Response.json({ error: "Reservasi foto tidak sesuai." }, { status: 409 });
      return Response.json({ id, key: objectKey, type: data.type, size: data.size, thumbnailKey, thumbnailType: data.thumbnailType, thumbnailSize: data.thumbnailSize, ready: true, remaining: reservationData.remaining }, { headers: { "Cache-Control": "no-store" } });
    }
    const uploadUrl = createR2UploadUrl(objectKey, data.type, data.size!);
    const thumbnailUploadUrl = createR2UploadUrl(thumbnailKey, data.thumbnailType, data.thumbnailSize!);
    return Response.json({ id, key: objectKey, uploadUrl, type: data.type, size: data.size, thumbnailKey, thumbnailUploadUrl, thumbnailType: data.thumbnailType, thumbnailSize: data.thumbnailSize, remaining: reservationData?.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    if (reservationId) await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/delete_photo_release_quota`, { method: "POST", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ photo_id: reservationId }), cache: "no-store" }).catch(() => undefined);
    return Response.json({ error: "Upload belum dapat disiapkan. Silakan coba lagi." }, { status: 503 });
  }
}
