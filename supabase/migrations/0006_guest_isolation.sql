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
