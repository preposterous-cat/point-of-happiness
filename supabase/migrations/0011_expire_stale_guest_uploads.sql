create or replace function public.expire_stale_guest_uploads()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  expired integer;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  update public.photos
  set status = 'deleted'
  where status = 'pending' and created_at < now() - interval '15 minutes';
  get diagnostics expired = row_count;
  return expired;
end;
$$;

revoke all on function public.expire_stale_guest_uploads() from public, anon, authenticated;
grant execute on function public.expire_stale_guest_uploads() to service_role;
