create or replace function public.publish_guest_photo(photo_id uuid, event_id uuid, guest_id uuid, original_path text, thumbnail_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  photo_row public.photos%rowtype;
  target public.events%rowtype;
  guest_limit integer;
  event_used integer;
  guest_used integer;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into photo_row from public.photos p
  where p.id = publish_guest_photo.photo_id
    and p.event_id = publish_guest_photo.event_id
    and p.guest_id = publish_guest_photo.guest_id
  for update;
  if not found or photo_row.original_key <> publish_guest_photo.original_path or photo_row.thumbnail_key <> publish_guest_photo.thumbnail_path then raise exception 'upload not found' using errcode = '22023'; end if;
  select * into target from public.events e where e.id = publish_guest_photo.event_id;
  select coalesce(g.quota_override, target.default_guest_quota)
    into guest_limit
    from public.guests g
   where g.event_id = publish_guest_photo.event_id
     and g.id = publish_guest_photo.guest_id;
  select u.used_count into event_used
    from public.event_photo_usage u
   where u.event_id = publish_guest_photo.event_id;
  select u.used_count into guest_used
    from public.guest_photo_usage u
   where u.event_id = publish_guest_photo.event_id
     and u.guest_id = publish_guest_photo.guest_id;
  if photo_row.status = 'ready' then
    return jsonb_build_object('ready', true, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), guest_limit - coalesce(guest_used, 0))));
  end if;
  if photo_row.status <> 'pending' then raise exception 'upload not pending' using errcode = '22023'; end if;
  update public.photos set status = 'ready' where id = photo_row.id returning * into photo_row;
  if not found then raise exception 'upload not published' using errcode = '40001'; end if;
  return jsonb_build_object('ready', true, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), guest_limit - coalesce(guest_used, 0))));
end;
$$;

revoke all on function public.publish_guest_photo(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.publish_guest_photo(uuid, uuid, uuid, text, text) to service_role;
