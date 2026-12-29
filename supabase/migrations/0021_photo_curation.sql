alter table public.photos
  add column if not exists analysis_version text,
  add column if not exists sharpness_score numeric,
  add column if not exists brightness_score numeric,
  add column if not exists perceptual_hash text;

alter table public.photos
  add constraint photos_event_id_id_key unique (event_id, id);

create table if not exists public.photo_curation (
  event_id uuid not null references public.events(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  decision text not null check (decision in ('selected', 'dismissed')),
  updated_at timestamptz not null default now(),
  primary key (event_id, photo_id),
  foreign key (event_id, photo_id) references public.photos(event_id, id) on delete cascade
);

create index if not exists photos_event_analysis_idx on public.photos(event_id, status, sharpness_score, brightness_score);
create index if not exists photo_curation_event_idx on public.photo_curation(event_id, decision);
alter table public.photo_curation enable row level security;
