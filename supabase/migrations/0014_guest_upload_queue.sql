create or replace function public.reserve_guest_photo(session_hash text, photo_id uuid, original_path text, thumbnail_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.guest_sessions%rowtype;
  target public.events%rowtype;
  guest_limit integer;
  event_used integer;
  guest_used integer;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if session_hash is null or photo_id is null or original_path is null or thumbnail_path is null then
    raise exception 'invalid photo data' using errcode = '22023';
  end if;
  select * into session_row from public.guest_sessions where token_hash = session_hash and expires_at > now();
  if not found then raise exception 'invalid guest session' using errcode = '42501'; end if;
  select * into target from public.events where id = session_row.event_id for update;
  if now() >= ((target.event_date + target.upload_days_after + 1)::timestamp at time zone 'UTC') then
    raise exception 'uploads closed' using errcode = '22023';
  end if;
  select coalesce(quota_override, target.default_guest_quota) into guest_limit from public.guests where event_id = target.id and id = session_row.guest_id;
  if guest_limit is null then raise exception 'invalid guest session' using errcode = '42501'; end if;
  select count(*) into event_used from public.photos where event_id = target.id and status <> 'deleted';
  select count(*) into guest_used from public.photos where event_id = target.id and guest_id = session_row.guest_id and status <> 'deleted';
  if exists (select 1 from public.photos where id = photo_id) then
    if exists (select 1 from public.photos where id = photo_id and event_id = target.id and guest_id = session_row.guest_id and status in ('pending', 'ready')) then
      return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'status', (select status from public.photos where id = photo_id), 'original_path', (select original_key from public.photos where id = photo_id), 'thumbnail_path', (select thumbnail_key from public.photos where id = photo_id), 'remaining', greatest(0, least(target.max_photos - event_used, guest_limit - guest_used)));
    end if;
    raise exception 'photo id already exists' using errcode = '23505';
  end if;
  if event_used >= target.max_photos or guest_used >= guest_limit then
    raise exception 'photo quota reached' using errcode = '23514';
  end if;
  insert into public.photos(id, event_id, guest_id, original_key, thumbnail_key)
  values(photo_id, target.id, session_row.guest_id, original_path, thumbnail_path);
  return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id, 'remaining', greatest(0, least(target.max_photos - event_used - 1, guest_limit - guest_used - 1)));
end;
$$;
