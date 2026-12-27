import { currentAdmin } from "@/lib/auth/admin";
import { getAdminEventGuestSummary, getAdminEventPhotoGroups, getAdminEventPhotoTotal, getAdminEventPhotos, isEventAdmin } from "@/lib/admin/workspace";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!uuid.test(id)) return Response.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  try {
    if (!(await isEventAdmin(admin.id, id))) return Response.json({ error: "Akses acara ditolak." }, { status: 403 });
  } catch {
    return Response.json({ error: "Gagal memeriksa akses acara." }, { status: 502 });
  }
  const search = new URL(request.url).searchParams;
  // all=1 mengembalikan ID seluruh foto acara dikelompokkan per pengunggah (dipakai pilih semua untuk acara besar).
  if (search.get("all") === "1") {
    try {
      return Response.json({ groups: await getAdminEventPhotoGroups(id) }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return Response.json({ error: "Galeri gagal dimuat." }, { status: 502 });
    }
  }
  if (search.get("summary") === "1") {
    try {
      const [guests, total] = await Promise.all([getAdminEventGuestSummary(id), getAdminEventPhotoTotal(id)]);
      return Response.json({ guests, total }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return Response.json({ error: "Galeri gagal dimuat." }, { status: 502 });
    }
  }
  const before = search.get("before");
  const beforeId = search.get("beforeId");
  const cursor = before && beforeId && !Number.isNaN(Date.parse(before)) && uuid.test(beforeId) ? { before, beforeId } : undefined;
  const [result, guests] = await Promise.all([
    getAdminEventPhotos(id, cursor),
    cursor ? Promise.resolve(null) : getAdminEventGuestSummary(id).catch(() => null),
  ]);
  if (result.error) return Response.json({ error: "Galeri gagal dimuat." }, { status: 502 });
  return Response.json({ photos: result.photos, hasMore: result.hasMore, next: result.next, total: result.total, guests }, { headers: { "Cache-Control": "no-store" } });
}
