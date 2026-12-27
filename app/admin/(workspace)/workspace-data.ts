import { photoUrl } from "@/app/landing/data";

export type EventRole = "owner" | "admin";
export type EventCategory = "Akad" | "Resepsi" | "Lainnya";

export type WorkspaceEvent = {
  id: string;
  slug: string;
  name: string;
  date: string;
  role: EventRole;
  startHour: number;
  endHour: number;
  timeLabel: string;
  location: string;
  category: EventCategory;
  categoryLabel: string;
  guestCount: number;
  photoCount: number;
  maxPhotos: number;
  maxGuests: number;
  defaultGuestQuota: number;
  uploadDays: number;
  galleryDays: number;
  retentionDays: number;
  driveSync: boolean;
  thumbnail: string | null;
  isDemo: boolean;
};

export type RawEventRow = {
  id: string;
  slug: string;
  name: string;
  event_date: string;
  max_photos: number;
  max_guests: number;
  default_guest_quota?: number;
  upload_days_after?: number;
  gallery_days_after?: number;
  retention_days_after_gallery?: number;
  drive_sync_enabled?: boolean;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  category?: EventCategory | null;
  category_other?: string | null;
  role: EventRole;
};

export function resolveEvents(events: WorkspaceEvent[], todayIso: string) {
  const ordered = [...(events.length ? events : buildDemoEvents(todayIso))].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return { events: ordered, isDemo: !events.length };
}

export function parseIso(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, days: number) {
  const date = parseIso(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseIso(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addMonths(iso: string, months: number) {
  const date = parseIso(`${iso.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function monthStart(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function todayInJakarta() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatDateLong(iso: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
    ...options,
  }).format(parseIso(iso));
}

export function formatMonthYear(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(parseIso(iso));
}

export function formatDateShort(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(parseIso(iso));
}

export function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function weekDays(iso: string) {
  const day = parseIso(iso).getUTCDay();
  const mondayOffset = (day + 6) % 7;
  const start = addDays(iso, -mondayOffset);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function monthGrid(monthIso: string) {
  const start = monthStart(monthIso);
  const day = parseIso(start).getUTCDay();
  const gridStart = addDays(start, -((day + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

function parseTimeValue(value: string | null | undefined) {
  const match = value?.match(/^(\d{2}):(\d{2})/);
  return match ? Number(match[1]) + Number(match[2]) / 60 : null;
}

function formatTimeValue(value: string | null | undefined) {
  return value?.slice(0, 5).replace(":", ".") ?? "";
}

export function toWorkspaceEvent(row: RawEventRow, guestCount: number, photoCount: number): WorkspaceEvent {
  const startHour = parseTimeValue(row.start_time);
  const endHour = parseTimeValue(row.end_time);
  const hasTime = startHour !== null && endHour !== null && endHour > startHour;
  const category = row.category ?? "Lainnya";
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    date: row.event_date,
    role: row.role,
    startHour: hasTime ? startHour : 9,
    endHour: hasTime ? endHour : 11,
    timeLabel: hasTime ? `${formatTimeValue(row.start_time)} – ${formatTimeValue(row.end_time)}` : "Waktu belum diatur",
    location: row.location?.trim() || "Lokasi belum diatur",
    category,
    categoryLabel: category === "Lainnya" && row.category_other?.trim() ? row.category_other.trim() : category,
    guestCount,
    photoCount,
    maxPhotos: row.max_photos,
    maxGuests: row.max_guests,
    defaultGuestQuota: row.default_guest_quota ?? 50,
    uploadDays: row.upload_days_after ?? 7,
    galleryDays: row.gallery_days_after ?? 30,
    retentionDays: row.retention_days_after_gallery ?? 30,
    driveSync: row.drive_sync_enabled ?? false,
    thumbnail: null,
    isDemo: false,
  };
}

const demoPhotoIds = [35546899, 30792361, 8695488, 37912250, 33897420, 15641351, 8296801, 34677202, 30146471, 17529971, 19717356, 14079709];

const demoSeeds: Array<Omit<WorkspaceEvent, "id" | "slug" | "date" | "isDemo" | "thumbnail" | "categoryLabel" | "defaultGuestQuota" | "uploadDays" | "galleryDays" | "retentionDays" | "driveSync"> & { offset: number; photoId: number }> = [
  { offset: 0, name: "Raka & Sinta", startHour: 8, endHour: 10, timeLabel: "08.00 – 10.00", location: "Balai Kartini, Jakarta", category: "Akad", role: "owner", guestCount: 86, photoCount: 312, maxPhotos: 40000, maxGuests: 800, photoId: demoPhotoIds[0] },
  { offset: 0, name: "Dimas & Ayu", startHour: 11, endHour: 13, timeLabel: "11.00 – 13.00", location: "Gedung Arsip, Bandung", category: "Resepsi", role: "admin", guestCount: 142, photoCount: 486, maxPhotos: 40000, maxGuests: 800, photoId: 30146471 },
  { offset: 2, name: "Bagas & Nadia", startHour: 9, endHour: 11, timeLabel: "09.00 – 11.00", location: "Taman Bunga Ciputra, Jakarta", category: "Akad", role: "owner", guestCount: 64, photoCount: 208, maxPhotos: 40000, maxGuests: 800, photoId: 15641351 },
  { offset: 4, name: "Fajar & Laras", startHour: 16, endHour: 19, timeLabel: "16.00 – 19.00", location: "Villa Lembang, Bandung", category: "Resepsi", role: "admin", guestCount: 118, photoCount: 355, maxPhotos: 40000, maxGuests: 800, photoId: 34677202 },
  { offset: 7, name: "Yoga & Putri", startHour: 10, endHour: 12, timeLabel: "10.00 – 12.00", location: "Pendopo Ndalem, Yogyakarta", category: "Lainnya", role: "owner", guestCount: 52, photoCount: 134, maxPhotos: 40000, maxGuests: 800, photoId: 8695488 },
  { offset: -2, name: "Hendra & Maya", startHour: 13, endHour: 15, timeLabel: "13.00 – 15.00", location: "Rumah Keluarga, Semarang", category: "Lainnya", role: "admin", guestCount: 38, photoCount: 96, maxPhotos: 40000, maxGuests: 800, photoId: 8296801 },
];

export function buildDemoEvents(todayIso: string): WorkspaceEvent[] {
  return demoSeeds.map((seed, index) => ({
    ...seed,
    id: `demo-${index}`,
    slug: `contoh-${index + 1}`,
    date: addDays(todayIso, seed.offset),
    categoryLabel: seed.category,
    defaultGuestQuota: 50,
    uploadDays: 7,
    galleryDays: 30,
    retentionDays: 30,
    driveSync: false,
    thumbnail: photoUrl({ id: seed.photoId, alt: `${seed.name} (contoh)` }, 500),
    isDemo: true,
  }));
}

export const demoNotifications = [
  { id: "n1", title: "Galeri Raka & Sinta aktif 30 hari lagi", detail: "Ingatkan pengantin untuk mengunduh album sebelum masa retensi.", time: "10 menit lalu" },
  { id: "n2", title: "3 foto baru terkumpul di album", detail: "Tamu baru saja mengunggah foto dari resepsi.", time: "2 jam lalu" },
];

export type DemoPhoto = {
  id: string;
  photoId: number;
  alt: string;
  guest: string;
  time: string;
  category: EventCategory;
};

export const demoAlbumPhotos: DemoPhoto[] = [
  { id: "p1", photoId: 35546899, alt: "Pengantin bertukar janji di upacara pernikahan luar ruangan", guest: "Sinta", time: "08.12", category: "Akad" },
  { id: "p2", photoId: 30792361, alt: "Pasangan berfoto prewedding di hutan", guest: "Raka", time: "08.20", category: "Akad" },
  { id: "p3", photoId: 8695488, alt: "Pengantin keluar disambut konfeti para tamu", guest: "Dimas", time: "08.34", category: "Resepsi" },
  { id: "p4", photoId: 37912250, alt: "Potret pasangan prewedding di luar ruangan", guest: "Ayu", time: "08.41", category: "Akad" },
  { id: "p5", photoId: 33897420, alt: "Pengantin bergandengan tangan di tengah konfeti", guest: "Bagas", time: "08.55", category: "Akad" },
  { id: "p6", photoId: 15641351, alt: "Pengantin di upacara pernikahan saat senja", guest: "Nadia", time: "09.02", category: "Akad" },
  { id: "p7", photoId: 8296801, alt: "Pasangan berpose dalam balutan busana pengantin", guest: "Fajar", time: "09.18", category: "Resepsi" },
  { id: "p8", photoId: 34677202, alt: "Suasana resepsi pernikahan saat matahari terbenam", guest: "Laras", time: "09.27", category: "Resepsi" },
  { id: "p9", photoId: 30146471, alt: "Pesta resepsi pernikahan di luar ruangan yang meriah", guest: "Yoga", time: "09.40", category: "Resepsi" },
  { id: "p10", photoId: 17529971, alt: "Tamu tersenyum berfoto bersama pengantin", guest: "Putri", time: "09.52", category: "Resepsi" },
  { id: "p11", photoId: 19717356, alt: "Tamu memotret pengantin dengan ponsel", guest: "Maya", time: "10.05", category: "Lainnya" },
  { id: "p12", photoId: 14079709, alt: "Tamu dan pengantin wanita berfoto selfie di resepsi", guest: "Hendra", time: "10.16", category: "Lainnya" },
];

export type DemoGuest = { id: string; name: string; quota: number; photos: number; joinedAt: string };

export const demoGuests: DemoGuest[] = [
  { id: "g1", name: "Sinta", quota: 50, photos: 12, joinedAt: "Hari ini, 08.05" },
  { id: "g2", name: "Raka", quota: 50, photos: 8, joinedAt: "Hari ini, 08.11" },
  { id: "g3", name: "Dimas", quota: 50, photos: 14, joinedAt: "Hari ini, 08.22" },
  { id: "g4", name: "Ayu", quota: 50, photos: 6, joinedAt: "Hari ini, 08.30" },
  { id: "g5", name: "Bagas", quota: 50, photos: 9, joinedAt: "Hari ini, 08.47" },
  { id: "g6", name: "Nadia", quota: 0, photos: 0, joinedAt: "Hari ini, 09.01" },
  { id: "g7", name: "Fajar", quota: 50, photos: 11, joinedAt: "Hari ini, 09.12" },
  { id: "g8", name: "Laras", quota: 50, photos: 7, joinedAt: "Hari ini, 09.25" },
];
