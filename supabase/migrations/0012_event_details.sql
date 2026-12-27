alter table public.events
  add column start_time time,
  add column end_time time,
  add column location text,
  add column category text not null default 'Lainnya',
  add column category_other text;

alter table public.events
  add constraint events_location_length_check check (location is null or length(trim(location)) between 1 and 200),
  add constraint events_category_check check (category in ('Akad', 'Resepsi', 'Lainnya')),
  add constraint events_category_other_length_check check (category_other is null or length(trim(category_other)) between 1 and 40),
  add constraint events_time_range_check check (start_time is null or end_time is null or end_time > start_time);

drop function public.create_event_for_admin(text, text, date, text, text, uuid);

create or replace function public.create_event_for_admin(
  event_name text,
  event_slug text,
  event_date_value date,
  qr_hash text,
  qr_token_encrypted text,
  admin_user_id uuid,
  event_start_time time default null,
  event_end_time time default null,
  event_location text default null,
  event_category text default 'Lainnya',
  event_category_other text default null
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
     or qr_token_encrypted is null or length(qr_token_encrypted) > 256 or admin_user_id is null
     or event_category is null or event_category not in ('Akad', 'Resepsi', 'Lainnya')
     or (event_category = 'Lainnya' and (event_category_other is null or length(trim(event_category_other)) not between 1 and 40))
     or (event_category <> 'Lainnya' and event_category_other is not null)
     or (event_location is not null and length(trim(event_location)) not between 1 and 200)
     or (event_start_time is null) <> (event_end_time is null)
     or (event_start_time is not null and event_end_time is not null and event_end_time <= event_start_time) then
    raise exception 'invalid event data' using errcode = '22023';
  end if;
  insert into public.events (name, slug, event_date, qr_token_hash, qr_token_encrypted, start_time, end_time, location, category, category_other)
  values (event_name, event_slug, event_date_value, qr_hash, qr_token_encrypted, event_start_time, event_end_time,
          case when event_location is null then null else trim(event_location) end,
          event_category,
          case when event_category_other is null then null else trim(event_category_other) end)
  returning id into created_id;
  insert into public.event_admins (event_id, user_id, role) values (created_id, admin_user_id, 'owner');
  return jsonb_build_object('id', created_id);
end;
$$;
revoke execute on function public.create_event_for_admin(text, text, date, text, text, uuid, time, time, text, text, text) from public, anon, authenticated;
grant execute on function public.create_event_for_admin(text, text, date, text, text, uuid, time, time, text, text, text) to service_role;
