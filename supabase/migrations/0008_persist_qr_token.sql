alter table public.events add column qr_token_encrypted text;

revoke all on public.events from public, anon, authenticated;
grant select (id, slug, name, event_date, max_photos, max_guests, default_guest_quota, upload_days_after, gallery_days_after, retention_days_after_gallery, drive_sync_enabled, created_at) on public.events to authenticated;
grant update (name, event_date, max_photos, max_guests, default_guest_quota, upload_days_after, gallery_days_after, retention_days_after_gallery, drive_sync_enabled) on public.events to authenticated;
