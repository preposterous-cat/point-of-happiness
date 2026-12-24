alter table public.events alter column max_photos set default 5;
update public.events set max_photos = 5;
