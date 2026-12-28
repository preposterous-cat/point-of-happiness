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

  select * into session_row
    from public.guest_sessions s
   where s.token_hash = reserve_guest_photo.session_hash
     and s.expires_at > now();
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;

  -- Do validation before taking the quota-counter locks.
  select * into target from public.events e where e.id = session_row.event_id for share;
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;
  if now() >= ((target.event_date + target.upload_days_after + 1)::timestamp at time zone 'UTC') then raise exception 'uploads closed' using errcode = '22023'; end if;

  select coalesce(g.quota_override, target.default_guest_quota)
    into guest_limit
    from public.guests g
   where g.event_id = target.id
     and g.id = session_row.guest_id
   for share;
  if guest_limit is null then raise exception 'invalid guest session' using errcode = '42501'; end if;

  select * into existing from public.photos p where p.id = reserve_guest_photo.photo_id;
  if found then
    if existing.event_id = target.id and existing.guest_id = session_row.guest_id and existing.status in ('pending', 'ready') then
      if existing.original_key <> reserve_guest_photo.original_path or existing.thumbnail_key <> reserve_guest_photo.thumbnail_path then raise exception 'photo paths do not match' using errcode = '22023'; end if;
      select u.used_count into event_used from public.event_photo_usage u where u.event_id = target.id;
      select u.used_count into guest_used from public.guest_photo_usage u where u.event_id = target.id and u.guest_id = session_row.guest_id;
      return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'status', existing.status, 'original_path', existing.original_key, 'thumbnail_path', existing.thumbnail_key, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), guest_limit - coalesce(guest_used, 0))));
    end if;
    raise exception 'photo id already exists' using errcode = '23505';
  end if;

  insert into public.event_photo_usage(event_id) values (target.id) on conflict (event_id) do nothing;
  insert into public.guest_photo_usage(event_id, guest_id) values (target.id, session_row.guest_id) on conflict (event_id, guest_id) do nothing;

  -- UPDATE obtains the counter-row lock only after all non-quota work is done.
  update public.event_photo_usage u
     set used_count = u.used_count + 1, updated_at = now()
   where u.event_id = target.id
     and u.used_count < target.max_photos
  returning u.used_count into event_used;
  if not found then raise exception 'photo quota reached' using errcode = '23514'; end if;

  update public.guest_photo_usage u
     set used_count = u.used_count + 1, updated_at = now()
   where u.event_id = target.id
     and u.guest_id = session_row.guest_id
     and u.used_count < guest_limit
  returning u.used_count into guest_used;
  if not found then raise exception 'photo quota reached' using errcode = '23514'; end if;

  insert into public.photos(id, event_id, guest_id, original_key, thumbnail_key)
  values (photo_id, target.id, session_row.guest_id, original_path, thumbnail_path);
  return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'status', 'pending', 'remaining', greatest(0, least(target.max_photos - event_used, guest_limit - guest_used)));
end;
$$;

revoke all on function public.reserve_guest_photo(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.reserve_guest_photo(text, uuid, text, text) to service_role;

revoke insert, update, delete on public.photos from authenticated;
grant select on public.photos to authenticated;
