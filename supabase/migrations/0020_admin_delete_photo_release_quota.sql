create or replace function public.admin_delete_photo_release_quota(photo_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  photo_row public.photos%rowtype;
begin
  if (select auth.role()) is distinct from 'service_role' then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into photo_row
    from public.photos
   where id = admin_delete_photo_release_quota.photo_id
   for update;
  if not found or photo_row.status not in ('ready', 'hidden') then
    return jsonb_build_object('changed', false);
  end if;
  update public.photos set status = 'deleted' where id = photo_row.id returning * into photo_row;
  update public.event_photo_usage
     set used_count = greatest(0, used_count - 1), updated_at = now()
   where event_id = photo_row.event_id;
  update public.guest_photo_usage
     set used_count = greatest(0, used_count - 1), updated_at = now()
   where event_id = photo_row.event_id and guest_id = photo_row.guest_id;
  return jsonb_build_object('changed', true, 'original_path', photo_row.original_key, 'thumbnail_path', photo_row.thumbnail_key);
end;
$$;

revoke all on function public.admin_delete_photo_release_quota(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_photo_release_quota(uuid) to service_role;
