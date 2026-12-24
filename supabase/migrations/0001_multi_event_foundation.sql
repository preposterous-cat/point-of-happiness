create extension if not exists pgcrypto with schema extensions;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  event_date date not null,
  qr_token_hash text not null check (qr_token_hash ~ '^[0-9a-f]{64}$'),
  max_photos integer not null default 40000 check (max_photos > 0),
  max_guests integer not null default 800 check (max_guests > 0),
  default_guest_quota integer not null default 50 check (default_guest_quota > 0),
  upload_days_after integer not null default 7 check (upload_days_after >= 0),
  gallery_days_after integer not null default 30 check (gallery_days_after >= 0),
  retention_days_after_gallery integer not null default 30 check (retention_days_after_gallery >= 0),
  drive_sync_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.event_admins (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  quota_override integer check (quota_override is null or quota_override >= 0),
  merged_into uuid,
  created_at timestamptz not null default now(),
  check (merged_into is null or merged_into <> id),
  unique (event_id, id),
  foreign key (event_id, merged_into) references public.guests(event_id, id)
);

create table public.photos (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  guest_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'ready', 'hidden', 'deleted')),
  original_key text not null unique check (original_key like ('events/' || event_id::text || '/%')),
  thumbnail_key text not null unique check (thumbnail_key like ('events/' || event_id::text || '/%')),
  created_at timestamptz not null default now(),
  foreign key (event_id, guest_id) references public.guests(event_id, id)
);

create index photos_event_created_idx on public.photos(event_id, created_at desc, id desc);
create index guests_event_name_idx on public.guests(event_id, lower(name));
create index event_admins_user_idx on public.event_admins(user_id, event_id);

create function public.is_event_admin(target_event uuid)
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.event_admins a
    where a.event_id = target_event and a.user_id = (select auth.uid())
  );
$$;
revoke execute on function public.is_event_admin(uuid) from public, anon;
grant execute on function public.is_event_admin(uuid) to authenticated;

alter table public.events enable row level security;
alter table public.event_admins enable row level security;
alter table public.guests enable row level security;
alter table public.photos enable row level security;

create policy events_admin_read on public.events for select to authenticated
  using (public.is_event_admin(id));
create policy events_owner_update on public.events for update to authenticated
  using (exists (select 1 from public.event_admins a where a.event_id = events.id and a.user_id = (select auth.uid()) and a.role = 'owner'))
  with check (exists (select 1 from public.event_admins a where a.event_id = events.id and a.user_id = (select auth.uid()) and a.role = 'owner'));
create policy event_admins_read on public.event_admins for select to authenticated
  using (user_id = (select auth.uid()) or public.is_event_admin(event_id));
create policy guests_admin_all on public.guests for all to authenticated
  using (public.is_event_admin(event_id)) with check (public.is_event_admin(event_id));
create policy photos_admin_all on public.photos for all to authenticated
  using (public.is_event_admin(event_id)) with check (public.is_event_admin(event_id));

revoke all on public.events, public.event_admins, public.guests, public.photos from public, anon, authenticated;
grant select (id, slug, name, event_date, max_photos, max_guests, default_guest_quota, upload_days_after, gallery_days_after, retention_days_after_gallery, drive_sync_enabled, created_at) on public.events to authenticated;
grant update (name, event_date, max_photos, max_guests, default_guest_quota, upload_days_after, gallery_days_after, retention_days_after_gallery, drive_sync_enabled) on public.events to authenticated;
grant select on public.event_admins to authenticated;
grant select, insert, update, delete on public.guests, public.photos to authenticated;

