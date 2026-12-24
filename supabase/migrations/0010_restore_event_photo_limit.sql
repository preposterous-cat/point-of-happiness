alter table public.events alter column max_photos set default 40000;
update public.events set max_photos = 40000;
