import "server-only";

export function appOrigin(request: Request) {
  const configured = process.env.APP_ORIGIN?.split(",").map((value) => value.trim()).filter(Boolean);
  return configured?.length ? new URL(configured[0]).origin : new URL(request.url).origin;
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
