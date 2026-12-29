import { createHash, createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";

const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();

async function headR2(key: string) {
  const endpoint = process.env.R2_ENDPOINT, bucket = process.env.R2_BUCKET_NAME, accessKey = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKey || !secret) throw new Error("R2 is not configured");
  const base = new URL(endpoint); const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date(); const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); const date = amzDate.slice(0, 8); const payloadHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `HEAD\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`; const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  return fetch(`${base.origin}${path}`, { method: "HEAD", headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${hmac(signingKey, toSign).toString("hex")}` }, cache: "no-store" });
}

async function verifyImage(key: string, type: string, size: number) {
  const endpoint = process.env.R2_ENDPOINT, bucket = process.env.R2_BUCKET_NAME, accessKey = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKey || !secret) throw new Error("R2 is not configured");
  const base = new URL(endpoint); const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date(); const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); const date = amzDate.slice(0, 8); const payloadHash = "UNSIGNED-PAYLOAD";
  const range = "bytes=0-11"; const signedHeaders = "host;range;x-amz-content-sha256;x-amz-date";
  const canonical = `GET\n${path}\n\n${signedHeaders.split(";").map((header) => `${header}:${header === "host" ? base.host : header === "range" ? range : header === "x-amz-content-sha256" ? payloadHash : amzDate}`).join("\n")}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`; const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const response = await fetch(`${base.origin}${path}`, { headers: { Range: range, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${hmac(signingKey, toSign).toString("hex")}` }, cache: "no-store" });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok || bytes.length !== Math.min(size, 12)) return false;
  return type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff : type === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : type === "image/webp" && bytes.subarray(0, 4).equals(Buffer.from("RIFF")) && bytes.subarray(8, 12).equals(Buffer.from("WEBP"));
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const { slug } = await params; const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  const body = await request.json().catch(() => null) as { id?: string; key?: string; type?: string; size?: number; thumbnailKey?: string; thumbnailType?: string; thumbnailSize?: number; analysisVersion?: string; sharpnessScore?: number; brightnessScore?: number; perceptualHash?: string } | null;
  if (!token || !body?.id || !body.key || !body.type || !body.thumbnailKey || body.thumbnailType !== "image/jpeg" || !Number.isSafeInteger(body.size) || body.size! < 1 || body.size! > 10 * 1024 * 1024 || !Number.isSafeInteger(body.thumbnailSize) || body.thumbnailSize! < 1 || body.thumbnailSize! > 2 * 1024 * 1024) return Response.json({ error: "Data upload tidak valid." }, { status: 400 });
  const url = process.env.SUPABASE_URL, serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return Response.json({ error: "Layanan upload belum tersedia." }, { status: 503 });
  try {
    const sessionHash = createHash("sha256").update(token).digest("hex");
    const sessionsResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/guest_sessions?select=event_id,guest_id&token_hash=eq.${sessionHash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, cache: "no-store" });
    if (!sessionsResponse.ok) return Response.json({ error: "Layanan upload sedang tidak tersedia." }, { status: 503 });
    const sessions: unknown = await sessionsResponse.json().catch(() => null);
    const session = Array.isArray(sessions) ? sessions[0] as { event_id?: string; guest_id?: string } | undefined : undefined;
    if (!session?.event_id || !session.guest_id || !body.key.startsWith(`events/${session.event_id}/${body.id}.`) || body.thumbnailKey !== `events/${session.event_id}/${body.id}.thumb.jpg`) return Response.json({ error: "Foto tidak sesuai dengan sesi acara." }, { status: 403 });
    const [eventResponse, rowResponse] = await Promise.all([
      fetch(`${url.replace(/\/$/, "")}/rest/v1/events?select=id&slug=eq.${encodeURIComponent(slug)}&id=eq.${session.event_id}&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, cache: "no-store" }),
      fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?select=id,original_key,thumbnail_key,status&event_id=eq.${session.event_id}&guest_id=eq.${session.guest_id}&id=eq.${encodeURIComponent(body.id)}&limit=1`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, cache: "no-store" }),
    ]);
    if (!eventResponse.ok || !rowResponse.ok) return Response.json({ error: "Layanan upload sedang tidak tersedia." }, { status: 503 });
    const [events, rows]: [unknown, unknown] = await Promise.all([
      eventResponse.json().catch(() => null),
      rowResponse.json().catch(() => null),
    ]);
    if (!Array.isArray(events) || events.length !== 1) return Response.json({ error: "Sesi tidak sesuai dengan acara." }, { status: 403 });
    const photo = Array.isArray(rows) ? rows[0] as { original_key?: string; thumbnail_key?: string; status?: string } | undefined : undefined;
    if (photo?.original_key !== body.key || photo.thumbnail_key !== body.thumbnailKey) return Response.json({ error: "Upload tidak ditemukan." }, { status: 404 });
    if (photo.status && photo.status !== "pending" && photo.status !== "ready") return Response.json({ error: "Upload sudah dibatalkan." }, { status: 409 });
    if (photo.status === "ready") {
      const ready = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/publish_guest_photo`, { method: "POST", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ photo_id: body.id, event_id: session.event_id, guest_id: session.guest_id, original_path: body.key, thumbnail_path: body.thumbnailKey }), cache: "no-store" });
      if (!ready.ok) return Response.json({ error: "Foto belum dapat diterbitkan." }, { status: 503 });
      const published = await ready.json().catch(() => null) as { remaining?: number } | null;
      return Response.json({ ok: true, remaining: published?.remaining }, { headers: { "Cache-Control": "no-store" } });
    }
    const analysisValid = body.analysisVersion === "v1" && Number.isFinite(body.sharpnessScore) && body.sharpnessScore! >= 0 && body.sharpnessScore! <= 100000 && Number.isFinite(body.brightnessScore) && body.brightnessScore! >= 0 && body.brightnessScore! <= 255 && typeof body.perceptualHash === "string" && /^[0-9a-f]{16}$/i.test(body.perceptualHash);
    if (body.analysisVersion && !analysisValid) return Response.json({ error: "Metadata kurasi tidak valid." }, { status: 400 });
    const [object, thumbnailObject] = await Promise.all([headR2(body.key), headR2(body.thumbnailKey)]);
    const size = Number(object.headers.get("content-length"));
    const thumbnailSize = Number(thumbnailObject.headers.get("content-length"));
    const originalMetadataValid = object.ok && object.headers.get("content-type") === body.type && size === body.size && size >= 1 && size <= 10 * 1024 * 1024;
    const thumbnailMetadataValid = thumbnailObject.ok && thumbnailObject.headers.get("content-type") === body.thumbnailType && thumbnailSize === body.thumbnailSize && thumbnailSize >= 1 && thumbnailSize <= 2 * 1024 * 1024;
    const [originalValid, thumbnailValid] = await Promise.all([
      originalMetadataValid ? verifyImage(body.key, body.type, size) : Promise.resolve(false),
      thumbnailMetadataValid ? verifyImage(body.thumbnailKey, body.thumbnailType, thumbnailSize) : Promise.resolve(false),
    ]);
    if (!originalMetadataValid || !originalValid || !thumbnailMetadataValid || !thumbnailValid) return Response.json({ error: "Upload foto ke penyimpanan belum terverifikasi." }, { status: 400 });
    if (analysisValid) {
      const analysis = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?id=eq.${encodeURIComponent(body.id)}&event_id=eq.${session.event_id}&guest_id=eq.${session.guest_id}&status=eq.pending`, { method: "PATCH", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ analysis_version: body.analysisVersion, sharpness_score: body.sharpnessScore, brightness_score: body.brightnessScore, perceptual_hash: body.perceptualHash }), cache: "no-store" });
      if (!analysis.ok) return Response.json({ error: "Metadata foto belum dapat disimpan." }, { status: 503 });
    }
    const ready = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/publish_guest_photo`, { method: "POST", headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ photo_id: body.id, event_id: session.event_id, guest_id: session.guest_id, original_path: body.key, thumbnail_path: body.thumbnailKey }), cache: "no-store" });
    if (!ready.ok) return Response.json({ error: "Foto belum dapat diterbitkan." }, { status: 503 });
    const published = await ready.json().catch(() => null) as { remaining?: number } | null;
    return Response.json({ ok: true, remaining: published?.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Upload belum dapat diselesaikan." }, { status: 503 }); }
}
