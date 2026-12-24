import { cookies } from "next/headers";
import { isSameOrigin } from "@/lib/http/same-origin";
import { logoutAdmin } from "@/lib/auth/admin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  await logoutAdmin((await cookies()).get("poh_admin")?.value);
  return Response.json({ ok: true });
}
