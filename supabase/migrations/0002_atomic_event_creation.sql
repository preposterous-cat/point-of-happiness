create function public.create_event_for_admin(
  event_name text,
  event_slug text,
  event_date_value date,
  qr_hash text,
  admin_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_id uuid;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if event_name is null or length(trim(event_name)) not between 1 and 120 then
    raise exception 'invalid event name' using errcode = '22023';
  end if;
  if event_slug is null or length(event_slug) > 80 or event_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'invalid event slug' using errcode = '22023';
  end if;
  if event_date_value is null or qr_hash is null or qr_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid event data' using errcode = '22023';
  end if;

  insert into public.events (name, slug, event_date, qr_token_hash)
  values (event_name, event_slug, event_date_value, qr_hash)
  returning id into created_id;

  insert into public.event_admins (event_id, user_id, role)
  values (created_id, admin_user_id, 'owner');

  return jsonb_build_object('id', created_id);
end;
$$;
revoke execute on function public.create_event_for_admin(text, text, date, text, uuid) from public, anon, authenticated;
grant execute on function public.create_event_for_admin(text, text, date, text, uuid) to service_role;
