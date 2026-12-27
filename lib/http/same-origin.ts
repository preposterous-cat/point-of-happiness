import "server-only";

export function appOrigin(request: Request) {
  // Prefer the origin the admin actually used so QR links match dev (localhost/LAN) and production domains.
  const origin = request.headers.get("origin");
  if (origin) {
    try { return new URL(origin).origin; } catch { /* fall through */ }
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || new URL(request.url).protocol.replace(":", "");
    try { return new URL(`${proto}://${host}`).origin; } catch { /* fall through */ }
  }
  const configured = process.env.APP_ORIGIN?.split(",").map((value) => value.trim()).filter(Boolean);
  if (configured?.length) return new URL(configured[0]).origin;
  return new URL(request.url).origin;
}

export function isSameOrigin(request: Request) {
  if (request.headers.get("sec-fetch-site")?.toLowerCase() === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const configuredOrigins = process.env.APP_ORIGIN?.split(",").map((value) => new URL(value.trim()).origin);
    const allowedOrigins = configuredOrigins?.length ? configuredOrigins : [new URL(request.url).origin];
    return allowedOrigins.includes(new URL(origin).origin);
  } catch {
    return false;
  }
}
