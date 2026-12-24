import { createHash, createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";

const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();

async function deleteR2(objectKey: string) {
  const endpoint = process.env.R2_ENDPOINT, bucket = process.env.R2_BUCKET_NAME, accessKey = process.env.R2_ACCESS_KEY_ID, secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKey || !secret) throw new Error("R2 is not configured");
  const base = new URL(endpoint); const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${objectKey.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date(); const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); const date = amzDate.slice(0, 8); const payloadHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `DELETE\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`; const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const response = await fetch(`${base.origin}${path}`, { method: "DELETE", headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${hmac(signingKey, toSign).toString("hex")}` } });
  if (!response.ok) throw new Error(`R2 delete failed (${response.status})`);
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const { slug } = await params; const token = (await cookies()).get(`guest_session_${slug}`)?.value;
  const body = await request.json().catch(() => null) as { id?: string } | null;
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !body?.id || !url || !key) return new Response(null, { status: 400 });
  const hash = createHash("sha256").update(token).digest("hex");
  try {
    const sessionsResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/guest_sessions?select=event_id,guest_id&token_hash=eq.${hash}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!sessionsResponse.ok) return new Response(null, { status: 503 });
    const sessions: unknown = await sessionsResponse.json().catch(() => null);
    const session = Array.isArray(sessions) ? sessions[0] as { event_id?: string; guest_id?: string } | undefined : undefined;
    const eventId = session?.event_id;
    if (!eventId || !session?.guest_id) return new Response(null, { status: 401 });
    const eventResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/events?select=id&slug=eq.${encodeURIComponent(slug)}&id=eq.${eventId}&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!eventResponse.ok) return new Response(null, { status: 503 });
    const events: unknown = await eventResponse.json().catch(() => null);
    if (!Array.isArray(events) || events.length !== 1) return new Response(null, { status: 403 });
    const rowResponse = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?select=original_key&id=eq.${encodeURIComponent(body.id)}&event_id=eq.${eventId}&guest_id=eq.${session.guest_id}&status=eq.pending&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" });
    if (!rowResponse.ok) return new Response(null, { status: 503 });
    const rows: unknown = await rowResponse.json().catch(() => null);
    const objectKey = Array.isArray(rows) ? (rows[0] as { original_key?: string } | undefined)?.original_key : undefined;
    if (!objectKey || !objectKey.startsWith(`events/${eventId}/`)) return new Response(null, { status: 404 });
    const deleted = await fetch(`${url.replace(/\/$/, "")}/rest/v1/photos?id=eq.${encodeURIComponent(body.id)}&event_id=eq.${eventId}&guest_id=eq.${session.guest_id}&status=eq.pending`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status: "deleted" }), cache: "no-store" });
    const changed: unknown = deleted.ok ? await deleted.json().catch(() => null) : null;
    if (!Array.isArray(changed)) return new Response(null, { status: 503 });
    if (changed.length === 1) await deleteR2(objectKey).catch(() => undefined);
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 503 }); }
}
