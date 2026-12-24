create or replace function public.create_event_for_admin(
  event_name text,
  event_slug text,
  event_date_value date,
  qr_hash text,
  qr_token_encrypted text,
  admin_user_id uuid
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare created_id uuid;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if event_name is null or length(trim(event_name)) not between 1 and 120
     or event_slug is null or length(event_slug) > 80 or event_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or event_date_value is null or qr_hash is null or qr_hash !~ '^[0-9a-f]{64}$'
     or qr_token_encrypted is null or length(qr_token_encrypted) > 256 or admin_user_id is null then
    raise exception 'invalid event data' using errcode = '22023';
  end if;
  insert into public.events (name, slug, event_date, qr_token_hash, qr_token_encrypted)
  values (event_name, event_slug, event_date_value, qr_hash, qr_token_encrypted)
  returning id into created_id;
  insert into public.event_admins (event_id, user_id, role) values (created_id, admin_user_id, 'owner');
  return jsonb_build_object('id', created_id);
end;
$$;
revoke execute on function public.create_event_for_admin(text, text, date, text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_event_for_admin(text, text, date, text, text, uuid) to service_role;
