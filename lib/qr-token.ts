import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key() {
  const encoded = process.env.QR_TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("QR_TOKEN_ENCRYPTION_KEY is required.");
  const value = Buffer.from(encoded, "base64");
  if (value.length !== 32) throw new Error("QR_TOKEN_ENCRYPTION_KEY must decode to 32 bytes.");
  return value;
}

export function encryptQrToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptQrToken(value: string) {
  const [ivPart, tagPart, ciphertextPart, extra] = value.split(".");
  if (!ivPart || !tagPart || !ciphertextPart || extra !== undefined) throw new Error("Invalid encrypted QR token.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextPart, "base64url")), decipher.final()]).toString("utf8");
}
