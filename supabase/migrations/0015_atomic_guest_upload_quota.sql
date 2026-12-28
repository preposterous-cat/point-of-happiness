create table if not exists public.event_photo_usage (
  event_id uuid primary key references public.events(id) on delete cascade,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.guest_photo_usage (
  event_id uuid not null,
  guest_id uuid not null,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (event_id, guest_id),
  foreign key (event_id, guest_id) references public.guests(event_id, id) on delete cascade
);

insert into public.event_photo_usage(event_id, used_count)
select e.id, coalesce(count(p.id) filter (where p.status <> 'deleted'), 0)::integer
from public.events e
left join public.photos p on p.event_id = e.id
group by e.id
on conflict (event_id) do update set used_count = excluded.used_count, updated_at = now();

insert into public.guest_photo_usage(event_id, guest_id, used_count)
select g.event_id, g.id, coalesce(count(p.id) filter (where p.status <> 'deleted'), 0)::integer
from public.guests g
left join public.photos p on p.event_id = g.event_id and p.guest_id = g.id
group by g.event_id, g.id
on conflict (event_id, guest_id) do update set used_count = excluded.used_count, updated_at = now();

alter table public.event_photo_usage enable row level security;
alter table public.guest_photo_usage enable row level security;
revoke all on public.event_photo_usage, public.guest_photo_usage from public, anon, authenticated;

create or replace function public.reserve_guest_photo(session_hash text, photo_id uuid, original_path text, thumbnail_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.guest_sessions%rowtype;
  target public.events%rowtype;
  guest_limit integer;
  event_used integer;
  guest_used integer;
  existing public.photos%rowtype;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  if session_hash is null or photo_id is null or original_path is null or thumbnail_path is null then raise exception 'invalid photo data' using errcode = '22023'; end if;
  select * into session_row from public.guest_sessions where token_hash = session_hash and expires_at > now();
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;
  select * into target from public.events where id = session_row.event_id for update;
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;
  if now() >= ((target.event_date + target.upload_days_after + 1)::timestamp at time zone 'UTC') then raise exception 'uploads closed' using errcode = '22023'; end if;
  select * into existing from public.photos where id = photo_id;
  if found then
    if existing.event_id = target.id and existing.guest_id = session_row.guest_id and existing.status in ('pending', 'ready') then
      select used_count into event_used from public.event_photo_usage where event_id = target.id;
      select used_count into guest_used from public.guest_photo_usage where event_id = target.id and guest_id = session_row.guest_id;
      return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'status', existing.status, 'original_path', existing.original_key, 'thumbnail_path', existing.thumbnail_key, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), coalesce(guest_used, 0) * 0 + coalesce((select quota_override from public.guests where event_id = target.id and id = session_row.guest_id), target.default_guest_quota) - coalesce(guest_used, 0))));
    end if;
    raise exception 'photo id already exists' using errcode = '23505';
  end if;
  select coalesce(quota_override, target.default_guest_quota) into guest_limit from public.guests where event_id = target.id and id = session_row.guest_id;
  if guest_limit is null then raise exception 'invalid guest session' using errcode = '42501'; end if;
  insert into public.event_photo_usage(event_id) values (target.id) on conflict (event_id) do nothing;
  insert into public.guest_photo_usage(event_id, guest_id) values (target.id, session_row.guest_id) on conflict (event_id, guest_id) do nothing;
  update public.event_photo_usage set used_count = used_count + 1, updated_at = now() where event_id = target.id and used_count < target.max_photos returning used_count into event_used;
  if not found then raise exception 'photo quota reached' using errcode = '23514'; end if;
  update public.guest_photo_usage set used_count = used_count + 1, updated_at = now() where event_id = target.id and guest_id = session_row.guest_id and used_count < guest_limit returning used_count into guest_used;
  if not found then raise exception 'photo quota reached' using errcode = '23514'; end if;
  insert into public.photos(id, event_id, guest_id, original_key, thumbnail_key) values(photo_id, target.id, session_row.guest_id, original_path, thumbnail_path);
  return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'status', 'pending', 'remaining', greatest(0, least(target.max_photos - event_used, guest_limit - guest_used)));
end;
$$;

create or replace function public.cancel_guest_photo(session_hash text, photo_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.guest_sessions%rowtype;
  photo_row public.photos%rowtype;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into session_row from public.guest_sessions where token_hash = session_hash and expires_at > now();
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;
  update public.photos set status = 'deleted' where id = photo_id and event_id = session_row.event_id and guest_id = session_row.guest_id and status = 'pending' returning * into photo_row;
  if not found then return jsonb_build_object('changed', false); end if;
  update public.event_photo_usage set used_count = greatest(0, used_count - 1), updated_at = now() where event_id = photo_row.event_id;
  update public.guest_photo_usage set used_count = greatest(0, used_count - 1), updated_at = now() where event_id = photo_row.event_id and guest_id = photo_row.guest_id;
  return jsonb_build_object('changed', true, 'original_path', photo_row.original_key, 'thumbnail_path', photo_row.thumbnail_key);
end;
$$;

create or replace function public.publish_guest_photo(photo_id uuid, event_id uuid, guest_id uuid, original_path text, thumbnail_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_status text;
  current_original text;
  current_thumbnail text;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  select status, original_key, thumbnail_key into current_status, current_original, current_thumbnail from public.photos where id = photo_id and public.photos.event_id = publish_guest_photo.event_id and public.photos.guest_id = publish_guest_photo.guest_id;
  if not found or current_original <> original_path or current_thumbnail <> thumbnail_path then raise exception 'upload not found' using errcode = '22023'; end if;
  if current_status = 'ready' then return jsonb_build_object('ready', true); end if;
  if current_status <> 'pending' then raise exception 'upload not pending' using errcode = '22023'; end if;
  update public.photos set status = 'ready' where id = photo_id and public.photos.event_id = publish_guest_photo.event_id and public.photos.guest_id = publish_guest_photo.guest_id and status = 'pending';
  return jsonb_build_object('ready', true);
end;
$$;

revoke all on function public.cancel_guest_photo(text, uuid), public.publish_guest_photo(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.cancel_guest_photo(text, uuid), public.publish_guest_photo(uuid, uuid, uuid, text, text) to service_role;
