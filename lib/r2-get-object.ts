import "server-only";
import { createHash, createHmac } from "node:crypto";

const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();

export async function getR2Object(key: string) {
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
  const canonical = `GET\n${path}\n\nhost:${base.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n\n${signedHeaders}\n${payloadHash}`;
  const scope = `${date}/auto/s3/aws4_request`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
  const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secret}`), date), "auto"), "s3"), "aws4_request");
  const signature = hmac(signingKey, toSign).toString("hex");
  const response = await fetch(`${base.origin}${path}`, {
    headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const contentTypes: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
  return { data: Buffer.from(await response.arrayBuffer()), contentType: contentTypes[ext] ?? "application/octet-stream", ext: ext || "jpg" };
}
