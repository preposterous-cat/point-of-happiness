import "server-only";
import { createHash, createHmac } from "node:crypto";

export function r2PublicUrl(key: string) {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) throw new Error("R2_PUBLIC_BASE_URL is not configured");
  const origin = new URL(base).origin + new URL(base).pathname.replace(/\/$/, "");
  return `${origin}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export async function deleteR2Object(key: string) {
  const endpoint = process.env.R2_ENDPOINT;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKey || !secret) throw new Error("R2 is not configured");
  const base = new URL(endpoint);
  const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `DELETE\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const signature = hmac(signingKey, toSign).toString("hex");
  const response = await fetch(`${base.origin}${path}`, {
    method: "DELETE",
    headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` },
    cache: "no-store",
  });
  // S3 DELETE idempotent: 204 sukses walau objek sudah tidak ada.
  if (!response.ok) throw new Error(`R2 delete failed (${response.status})`);
}

const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();

export function createR2UploadUrl(key: string, contentType: string, contentLength: number) {
  const endpoint = process.env.R2_ENDPOINT;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secret = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKey || !secret) throw new Error("R2 is not configured");
  const base = new URL(endpoint);
  const path = `${base.pathname.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const scope = `${date}/auto/s3/aws4_request`;
  const params = new URLSearchParams({ "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${accessKey}/${scope}`, "X-Amz-Date": amzDate, "X-Amz-Expires": "300", "X-Amz-SignedHeaders": "content-length;content-type;host" });
  const canonicalQuery = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  const payloadHash = "UNSIGNED-PAYLOAD";
  const canonical = `PUT\n${path}\n${canonicalQuery}\ncontent-length:${contentLength}\ncontent-type:${contentType}\nhost:${base.host}\n\ncontent-length;content-type;host\n${payloadHash}`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  params.set("X-Amz-Signature", hmac(signingKey, toSign).toString("hex"));
  return `${base.origin}${path}?${[...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&")}`;
}
