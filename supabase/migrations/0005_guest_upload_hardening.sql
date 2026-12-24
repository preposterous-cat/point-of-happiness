create or replace function public.start_guest_session(event_slug text, access_token text, guest_name text, session_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target public.events%rowtype;
  guest uuid;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if event_slug is null or access_token is null or guest_name is null or session_hash is null
     or length(trim(guest_name)) not between 1 and 100 or session_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid guest data' using errcode = '22023';
  end if;
  select * into target from public.events where slug = event_slug for update;
  if not found or encode(extensions.digest(access_token, 'sha256'), 'hex') is distinct from target.qr_token_hash then
    raise exception 'invalid event access' using errcode = '42501';
  end if;
  if now() >= ((target.event_date + target.upload_days_after + 1)::timestamp at time zone 'UTC') then
    raise exception 'uploads closed' using errcode = '22023';
  end if;
  if (select count(*) from public.guests where event_id = target.id and merged_into is null) >= target.max_guests then
    raise exception 'guest limit reached' using errcode = '23514';
  end if;
  insert into public.guests(event_id, name) values(target.id, trim(guest_name)) returning id into guest;
  insert into public.guest_sessions(event_id, guest_id, token_hash, expires_at)
  values(target.id, guest, session_hash, now() + interval '30 days');
  return jsonb_build_object('event_id', target.id, 'guest_id', guest);
end;
$$;

create or replace function public.reserve_guest_photo(session_hash text, photo_id uuid, original_path text, thumbnail_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.guest_sessions%rowtype;
  target public.events%rowtype;
  count_photos integer;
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
  select count(*) into count_photos from public.photos where event_id = target.id and guest_id = session_row.guest_id and status <> 'deleted';
  if count_photos >= coalesce((select quota_override from public.guests where event_id = target.id and id = session_row.guest_id), target.default_guest_quota) then
    raise exception 'guest quota reached' using errcode = '23514';
  end if;
  if (select count(*) from public.photos where event_id = target.id and status <> 'deleted') >= target.max_photos then
    raise exception 'event photo limit reached' using errcode = '23514';
  end if;
  insert into public.photos(id, event_id, guest_id, original_key, thumbnail_key)
  values(photo_id, target.id, session_row.guest_id, original_path, thumbnail_path);
  return jsonb_build_object('event_id', target.id, 'guest_id', session_row.guest_id);
end;
$$;
