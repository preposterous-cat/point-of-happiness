import { createHash, createHmac, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";

const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function hmac(key: Buffer | string, value: string) { return createHmac("sha256", key).update(value).digest(); }

async function putR2(endpoint: string, bucket: string, key: string, accessKey: string, secret: string, body: Buffer, contentType: string) {
  const base = new URL(endpoint);
  const host = base.host;
  const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update(body).digest("hex");
  const headers = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonical = `PUT\n${path}\n\n${headers}\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const signature = hmac(signingKey, toSign).toString("hex");
  const response = await fetch(`${base.origin}${path}`, { method: "PUT", headers: { "Content-Type": contentType, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` }, body: new Uint8Array(body) });
  if (!response.ok) throw new Error(`R2 upload failed (${response.status})`);
}

async function getR2(endpoint: string, bucket: string, key: string, accessKey: string, secret: string) {
  const base = new URL(endpoint); const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date(); const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); const date = amzDate.slice(0, 8); const payloadHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `GET\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`; const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request"); const signature = hmac(signingKey, toSign).toString("hex");
  return fetch(`${base.origin}${path}`, { headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` }, cache: "no-store" });
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const search = new URL(request.url).searchParams; const photoId = search.get("id"); const feed = search.get("feed") === "1"; const latest = search.get("latest") === "1";
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const endpoint = process.env.R2_ENDPOINT, bucket = process.env.R2_BUCKET_NAME, accessKey = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY;
  if ((!photoId && !feed && !latest) || !token || !url || !key || (photoId && (!endpoint || !bucket || !accessKey || !secret))) return new Response(null, { status: 404 });
  try {
    const sessionHash = createHash("sha256").update(token).digest("hex");
    const sessionResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/guest_sessions?select=event_id,guest_id&token_hash=eq.${sessionHash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    const sessions: unknown = sessionResponse.ok ? await sessionResponse.json().catch(() => null) : null;
    const session = Array.isArray(sessions) ? sessions[0] as { event_id?: string; guest_id?: string } | undefined : undefined;
    if (!session?.event_id || !session.guest_id) return new Response(null, { status: 404 });
    const guestEventResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/events?select=gallery_days_after,event_date&slug=eq.${encodeURIComponent(slug)}&id=eq.${session.event_id}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!guestEventResponse.ok) return Response.json({ error: "Layanan acara sedang tidak tersedia." }, { status: 503 });
    const guestEvents: unknown = await guestEventResponse.json().catch(() => null);
    const guestEvent = Array.isArray(guestEvents) ? guestEvents[0] as { gallery_days_after?: number; event_date?: string } | undefined : undefined;
    if (!guestEvent?.event_date || guestEvent.gallery_days_after === undefined) return Response.json({ error: "Acara tidak tersedia." }, { status: 404 });
    const galleryEnd = new Date(`${guestEvent.event_date}T00:00:00Z`); galleryEnd.setUTCDate(galleryEnd.getUTCDate() + guestEvent.gallery_days_after + 1);
    if (Date.now() >= galleryEnd.getTime()) return Response.json({ error: "Masa galeri sudah berakhir." }, { status: 410 });
    if (photoId) {
      const rowsResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?select=original_key&event_id=eq.${session.event_id}&id=eq.${encodeURIComponent(photoId)}&status=eq.ready&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
      const rows: unknown = rowsResponse.ok ? await rowsResponse.json().catch(() => null) : null;
      const photo = Array.isArray(rows) ? rows[0] as { original_key?: string } | undefined : undefined;
      if (!photo?.original_key || !photo.original_key.startsWith(`events/${session.event_id}/`)) return new Response(null, { status: 404 });
      const object = await getR2(endpoint!, bucket!, photo.original_key, accessKey!, secret!);
      if (!object.ok || !object.body) return new Response(null, { status: 404 });
      const contentTypes: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
      const contentType = contentTypes[photo.original_key.split(".").pop()?.toLowerCase() ?? ""];
      if (!contentType) return new Response(null, { status: 415 });
      const image = await object.arrayBuffer();
      return new Response(image, { headers: { "Content-Type": contentType, "Content-Length": String(image.byteLength), "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff" } });
    }
    const before = search.get("before"); const beforeId = search.get("beforeId");
    const photoParams = new URLSearchParams({ select: "id,guest_id,created_at,guests(name)", event_id: `eq.${session.event_id}`, status: "eq.ready", order: "created_at.desc,id.desc", limit: latest ? "100" : "21" });
    if (before && beforeId) photoParams.set("or", `(created_at.lt.${before},and(created_at.eq.${before},id.lt.${beforeId}))`);
    const rowsResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?${photoParams}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    const rows: unknown = rowsResponse.ok ? await rowsResponse.json().catch(() => null) : null;
    if (!Array.isArray(rows)) return Response.json({ error: "Feed tidak tersedia." }, { status: 503 });
    const photos = rows.slice(0, latest ? 100 : 20) as Array<{ id: string; guest_id: string; created_at: string; guests: { name: string } | null }>;
    return Response.json({ photos, hasMore: !latest && rows.length > 20 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return new Response(null, { status: 503 }); }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  if (!token) return Response.json({ error: "Sesi tamu berakhir. Buka kembali tautan QR." }, { status: 401 });
  const data = await request.formData().catch(() => null);
  const file = data?.get("photo");
  if (!(file instanceof File) || !Object.hasOwn(allowedTypes, file.type) || file.size < 1 || file.size > 10 * 1024 * 1024) return Response.json({ error: "Pilih JPG, PNG, atau WebP maksimal 10 MB." }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const signatureOk = file.type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff : file.type === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : file.type === "image/webp" && bytes.subarray(0, 4).equals(Buffer.from("RIFF")) && bytes.subarray(8, 12).equals(Buffer.from("WEBP"));
  if (!signatureOk) return Response.json({ error: "Isi file tidak cocok dengan format gambar." }, { status: 400 });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const endpoint = process.env.R2_ENDPOINT, bucket = process.env.R2_BUCKET_NAME, accessKey = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!url || !key || !endpoint || !bucket || !accessKey || !secret) return Response.json({ error: "Penyimpanan foto belum dikonfigurasi." }, { status: 503 });
  const sessionHash = createHash("sha256").update(token).digest("hex");
  let reservedPhoto: { id: string; eventId: string; originalKey: string; uploaded: boolean } | null = null;
  try {
    const sessionResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/guest_sessions?select=event_id,guest_id&token_hash=eq.${sessionHash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!sessionResponse.ok) return Response.json({ error: "Layanan sesi sedang tidak tersedia." }, { status: 503 });
    const sessions: unknown = await sessionResponse.json().catch(() => null);
    const session = Array.isArray(sessions) ? sessions[0] as { event_id?: string; guest_id?: string } | undefined : undefined;
    if (!session?.event_id || !session.guest_id) return Response.json({ error: "Sesi tamu berakhir. Buka kembali tautan QR." }, { status: 401 });
    const eventResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/events?select=id&slug=eq.${encodeURIComponent(slug)}&id=eq.${session.event_id}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!eventResponse.ok) return Response.json({ error: "Layanan acara sedang tidak tersedia." }, { status: 503 });
    const eventRows: unknown = await eventResponse.json().catch(() => null);
    if (!Array.isArray(eventRows) || !eventRows.length) return Response.json({ error: "Acara tidak sesuai dengan sesi Anda." }, { status: 403 });
    const id = randomUUID(); const prefix = `events/${session.event_id}/${id}`; const originalKey = `${prefix}.${allowedTypes[file.type]}`; const thumbnailKey = originalKey;
    const reservation = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/reserve_guest_photo`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ session_hash: sessionHash, photo_id: id, original_path: originalKey, thumbnail_path: thumbnailKey }), cache: "no-store" });
    if (!reservation.ok) {
      const error = await reservation.json().catch(() => null) as { code?: string } | null;
      if (reservation.status >= 500) return Response.json({ error: "Layanan upload sedang tidak tersedia." }, { status: 503 });
      if (error?.code === "23514") return Response.json({ error: "Kuota foto acara atau tamu sudah tercapai." }, { status: 409 });
      if (error?.code === "22023") return Response.json({ error: "Masa upload acara sudah berakhir." }, { status: 410 });
      return Response.json({ error: "Sesi tamu tidak valid." }, { status: 401 });
    }
    reservedPhoto = { id, eventId: session.event_id, originalKey, uploaded: true };
    await putR2(endpoint, bucket, originalKey, accessKey, secret, bytes, file.type);
    const ready = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?id=eq.${id}&event_id=eq.${session.event_id}&status=eq.pending`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status: "ready" }), cache: "no-store" });
    const published: unknown = ready.ok ? await ready.json().catch(() => null) : null;
    if (!Array.isArray(published) || published.length !== 1) throw new Error("Could not publish uploaded photo");
    return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    if (reservedPhoto) {
      const rollback = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?id=eq.${reservedPhoto.id}&event_id=eq.${reservedPhoto.eventId}&status=eq.pending`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status: "deleted" }), cache: "no-store" }).catch(() => null);
      const rolledBack: unknown = rollback?.ok ? await rollback.json().catch(() => null) : null;
      if (reservedPhoto.uploaded && Array.isArray(rolledBack) && rolledBack.length === 1) await deleteR2(endpoint, bucket, reservedPhoto.originalKey, accessKey, secret).catch(() => undefined);
    }
    return Response.json({ error: "Upload gagal. Silakan coba lagi." }, { status: 503 });
  }
}

async function deleteR2(endpoint: string, bucket: string, key: string, accessKey: string, secret: string) {
  const base = new URL(endpoint);
  const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date(); const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); const date = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `DELETE\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const signature = hmac(signingKey, toSign).toString("hex");
  const response = await fetch(`${base.origin}${path}`, { method: "DELETE", headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` } });
  if (!response.ok) throw new Error(`R2 delete failed (${response.status})`);
}
