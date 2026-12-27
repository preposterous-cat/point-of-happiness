import "server-only";

async function supabaseRequest<T>(path: string): Promise<T[]> {
  if (path.startsWith("/") || path.includes("..") || /^https?:\/\//i.test(path)) {
    throw new Error("Invalid Supabase REST path");
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server environment is not configured");

  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Supabase request failed (${response.status})`);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error("Unexpected Supabase response format");
  return rows as T[];
}

export async function supabaseRows<T>(path: string): Promise<T[]> {
  return supabaseRequest<T>(path);
}

export async function supabaseRest<T>(path: string): Promise<T | null> {
  return (await supabaseRequest<T>(path))[0] ?? null;
}

export async function supabaseCount(path: string): Promise<number> {
  if (path.startsWith("/") || path.includes("..") || /^https?:\/\//i.test(path)) {
    throw new Error("Invalid Supabase REST path");
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server environment is not configured");

  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
    method: "HEAD",
    headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Supabase count failed (${response.status})`);
  const total = response.headers.get("content-range")?.split("/")[1];
  const count = total && total !== "*" ? Number(total) : 0;
  return Number.isFinite(count) ? count : 0;
}
