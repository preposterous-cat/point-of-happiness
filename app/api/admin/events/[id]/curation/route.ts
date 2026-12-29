import { currentAdmin } from "@/lib/auth/admin";
import { isEventAdmin } from "@/lib/admin/workspace";
import { supabaseRows } from "@/lib/supabase/server";
import { isSameOrigin } from "@/lib/http/same-origin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function access(eventId: string) {
  const admin = await currentAdmin();
  if (!admin) return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!uuid.test(eventId)) return { error: Response.json({ error: "Acara tidak ditemukan." }, { status: 404 }) };
  try {
    if (!(await isEventAdmin(admin.id, eventId))) return { error: Response.json({ error: "Akses acara ditolak." }, { status: 403 }) };
  } catch { return { error: Response.json({ error: "Gagal memeriksa akses acara." }, { status: 502 }) }; }
  return { admin };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const checked = await access(id);
  if (checked.error) return checked.error;
  try {
    const rows: Array<{ id: string; sharpness_score: number | null; brightness_score: number | null; perceptual_hash: string | null; created_at: string }> = [];
    let cursor: { created_at: string; id: string } | undefined;
    for (;;) {
      const filter = cursor ? `&or=(created_at.lt.${encodeURIComponent(cursor.created_at)},and(created_at.eq.${encodeURIComponent(cursor.created_at)},id.lt.${encodeURIComponent(cursor.id)}))` : "";
      const page = await supabaseRows<{ id: string; sharpness_score: number | null; brightness_score: number | null; perceptual_hash: string | null; created_at: string }>(`photos?select=id,sharpness_score,brightness_score,perceptual_hash,created_at&event_id=eq.${id}&status=in.(ready,hidden)&analysis_version=not.is.null&order=created_at.desc,id.desc&limit=1000${filter}`);
      rows.push(...page);
      if (page.length < 1000) break;
      const last = page[page.length - 1];
      cursor = { created_at: last.created_at, id: last.id };
    }
    const decisions: Array<{ photo_id: string; decision: "selected" | "dismissed" }> = [];
    let decisionCursor = "";
    for (;;) {
      const after = decisionCursor ? `&photo_id=gt.${encodeURIComponent(decisionCursor)}` : "";
      const page = await supabaseRows<{ photo_id: string; decision: "selected" | "dismissed" }>(`photo_curation?select=photo_id,decision&event_id=eq.${id}&order=photo_id.asc&limit=1000${after}`);
      decisions.push(...page);
      if (page.length < 1000) break;
      decisionCursor = page[page.length - 1].photo_id;
    }
    const decisionMap = new Map(decisions.map((row) => [row.photo_id, row.decision]));
    const recommended = rows.filter((row) => row.sharpness_score !== null && row.brightness_score !== null && (row.sharpness_score < 180 || row.brightness_score < 35 || row.brightness_score > 235) && !decisionMap.has(row.id)).map((row) => ({ id: row.id, kind: row.sharpness_score! < 180 ? "blurry" : "lighting", sharpness: row.sharpness_score, brightness: row.brightness_score }));
    return Response.json({ recommendations: recommended, duplicateGroups: findDuplicateGroups(rows), decisions: Object.fromEntries(decisionMap) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Kurasi gagal dimuat." }, { status: 502 }); }
}

function hamming(left: string, right: string) {
  if (!/^[0-9a-f]{16}$/i.test(left) || !/^[0-9a-f]{16}$/i.test(right)) return 64;
  let count = 0;
  for (let index = 0; index < 16; index += 1) count += (Number.parseInt(left[index], 16) ^ Number.parseInt(right[index], 16)).toString(2).split("1").length - 1;
  return count;
}

function findDuplicateGroups(rows: Array<{ id: string; perceptual_hash: string | null }>) {
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    const current = parent.get(id) ?? id;
    if (current === id) return id;
    const root = find(current);
    parent.set(id, root);
    return root;
  };
  const union = (left: string, right: string) => {
    const leftRoot = find(left), rightRoot = find(right);
    if (leftRoot !== rightRoot) parent.set(rightRoot, leftRoot);
  };
  type Node = { id: string; hash: string; children: Map<number, Node> };
  const nodes = rows.filter((row) => row.perceptual_hash && /^[0-9a-f]{16}$/i.test(row.perceptual_hash)).map((row) => ({ id: row.id, hash: row.perceptual_hash!.toLowerCase(), children: new Map<number, Node>() }));
  let root: Node | undefined;
  const search = (current: Node, node: Node) => {
    const distance = hamming(current.hash, node.hash);
    if (current.id !== node.id && distance <= 6) union(current.id, node.id);
    for (const [edge, child] of current.children) if (edge >= distance - 6 && edge <= distance + 6) search(child, node);
  };
  for (const node of nodes) {
    if (!root) { root = node; continue; }
    search(root, node);
    let current = root;
    for (;;) {
      const distance = hamming(current.hash, node.hash);
      const child = current.children.get(distance);
      if (!child) { current.children.set(distance, node); break; }
      current = child;
    }
  }
  const byId = new Map(nodes.map((row) => [row.id, row.hash]));
  const groups = new Map<string, string[]>();
  for (const id of byId.keys()) {
    const root = find(id);
    const group = groups.get(root);
    if (group) group.push(id);
    else groups.set(root, [id]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  const checked = await access(id);
  if (checked.error) return checked.error;
  const body = await request.json().catch(() => null) as { photoId?: string; decision?: "selected" | "dismissed" | "clear" } | null;
  if (!body?.photoId || !uuid.test(body.photoId) || !body.decision || !["selected", "dismissed", "clear"].includes(body.decision)) return Response.json({ error: "Pilihan kurasi tidak valid." }, { status: 400 });
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Konfigurasi server belum lengkap." }, { status: 500 });
  try {
    const photo = await supabaseRows<{ id: string }>(`photos?select=id&event_id=eq.${id}&id=eq.${body.photoId}&status=in.(ready,hidden)&limit=1`);
    if (!photo.length) return Response.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    const collection = `${url.replace(/\/$/, "")}/rest/v1/photo_curation`;
    const endpoint = `${collection}?event_id=eq.${id}&photo_id=eq.${body.photoId}`;
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const response = body.decision === "clear"
      ? await fetch(endpoint, { method: "DELETE", headers, cache: "no-store" })
      : await fetch(collection, { method: "POST", headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ event_id: id, photo_id: body.photoId, decision: body.decision, updated_at: new Date().toISOString() }), cache: "no-store" });
    if (!response.ok) return Response.json({ error: "Pilihan kurasi gagal disimpan." }, { status: 502 });
    return Response.json({ ok: true, decision: body.decision }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Pilihan kurasi gagal disimpan." }, { status: 502 }); }
}
