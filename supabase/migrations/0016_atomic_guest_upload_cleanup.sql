create or replace function public.delete_photo_release_quota(photo_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  photo_row public.photos%rowtype;
  target public.events%rowtype;
  guest_limit integer;
  event_used integer;
  guest_used integer;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into photo_row from public.photos where id = delete_photo_release_quota.photo_id for update;
  if found and photo_row.status <> 'deleted' then
    update public.photos set status = 'deleted' where id = photo_row.id returning * into photo_row;
  else
    return jsonb_build_object('changed', false);
  end if;
  update public.event_photo_usage set used_count = greatest(0, used_count - 1), updated_at = now() where event_id = photo_row.event_id;
  update public.guest_photo_usage set used_count = greatest(0, used_count - 1), updated_at = now() where event_id = photo_row.event_id and guest_id = photo_row.guest_id;
  return jsonb_build_object('changed', true, 'original_path', photo_row.original_key, 'thumbnail_path', photo_row.thumbnail_key);
end;
$$;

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
  select * into photo_row from public.photos
  where id = publish_guest_photo.photo_id and public.photos.event_id = publish_guest_photo.event_id and public.photos.guest_id = publish_guest_photo.guest_id
  for update;
  if not found or photo_row.original_key <> original_path or photo_row.thumbnail_key <> thumbnail_path then raise exception 'upload not found' using errcode = '22023'; end if;
  select * into target from public.events where id = publish_guest_photo.event_id;
  select coalesce(g.quota_override, target.default_guest_quota) into guest_limit from public.guests g where g.event_id = publish_guest_photo.event_id and g.id = publish_guest_photo.guest_id;
  select u.used_count into event_used from public.event_photo_usage u where u.event_id = publish_guest_photo.event_id;
  select u.used_count into guest_used from public.guest_photo_usage u where u.event_id = publish_guest_photo.event_id and u.guest_id = publish_guest_photo.guest_id;
  if photo_row.status = 'ready' then return jsonb_build_object('ready', true, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), guest_limit - coalesce(guest_used, 0)))); end if;
  if photo_row.status <> 'pending' then raise exception 'upload not pending' using errcode = '22023'; end if;
  update public.photos set status = 'ready' where id = photo_row.id returning * into photo_row;
  if not found then raise exception 'upload not published' using errcode = '40001'; end if;
  return jsonb_build_object('ready', true, 'remaining', greatest(0, least(target.max_photos - coalesce(event_used, 0), guest_limit - coalesce(guest_used, 0))));
end;
$$;

create or replace function public.expire_stale_guest_uploads()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  expired integer := 0;
  photo_row record;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  for photo_row in select id from public.photos where status = 'pending' and created_at < now() - interval '15 minutes' loop
    perform public.delete_photo_release_quota(photo_row.id);
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;

revoke all on function public.delete_photo_release_quota(uuid) from public, anon, authenticated;
revoke all on function public.publish_guest_photo(uuid, uuid, uuid, text, text), public.cancel_guest_photo(text, uuid) from public, anon, authenticated;
grant execute on function public.delete_photo_release_quota(uuid), public.publish_guest_photo(uuid, uuid, uuid, text, text), public.cancel_guest_photo(text, uuid) to service_role;
