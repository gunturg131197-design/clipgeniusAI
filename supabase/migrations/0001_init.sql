-- ClipGenius AI — Personal Edition (PostgreSQL / Supabase)
-- Single-owner workspace. No credits, subscriptions, payments, teams or multi-tenant tables.
-- Apply with: supabase db push  (or paste into the SQL editor)

create extension if not exists "pgcrypto";

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner profile (auth.users is managed by Supabase Auth)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  locale text not null default 'id' check (locale in ('id','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enforce a single owner profile at the database level.
create unique index if not exists profiles_single_owner on public.profiles ((true));

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  source_type text not null default 'upload' check (source_type in ('upload','url')),
  status text not null default 'draft' check (status in ('draft','uploading','queued','analyzing','ready','failed')),
  language text not null default 'id',
  subtitle_language text not null default 'id',
  aspect_ratio text not null default '9:16' check (aspect_ratio in ('9:16','1:1','16:9')),
  target_platforms jsonb not null default '[]'::jsonb,
  clip_min_seconds integer not null default 20,
  clip_max_seconds integer not null default 60,
  clips_requested integer not null default 8,
  thumbnail_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_user on public.projects(user_id, created_at desc);
create index if not exists idx_projects_status on public.projects(status);

create table if not exists public.source_videos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'upload' check (kind in ('upload','url')),
  original_name text,
  mime_type text,
  size_bytes bigint not null default 0,
  storage_path text,
  source_url text,
  duration_seconds double precision not null default 0,
  width integer not null default 0,
  height integer not null default 0,
  fps double precision not null default 0,
  has_audio boolean not null default true,
  status text not null default 'pending' check (status in ('pending','ready','error')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists idx_source_videos_project on public.source_videos(project_id);

create table if not exists public.transcripts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  language text not null default 'id',
  provider text not null,
  full_text text not null,
  segments jsonb not null default '[]'::jsonb,
  words_available boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_transcripts_project on public.transcripts(project_id);

create table if not exists public.speakers (
  id uuid primary key default gen_random_uuid(),
  transcript_id uuid not null references public.transcripts(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  color text not null,
  talk_seconds double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_speakers_project on public.speakers(project_id);

create table if not exists public.detected_moments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  start_seconds double precision not null,
  end_seconds double precision not null,
  duration_seconds double precision not null,
  transcript_text text not null default '',
  category text not null default 'insight',
  hook text not null default '',
  virality_score integer not null default 0 check (virality_score between 0 and 100),
  score_breakdown jsonb not null default '{}'::jsonb,
  ai_reason text not null default '',
  status text not null default 'suggested' check (status in ('suggested','selected','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists idx_moments_project on public.detected_moments(project_id, virality_score desc);

create table if not exists public.generated_clips (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  moment_id uuid references public.detected_moments(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  start_seconds double precision not null,
  end_seconds double precision not null,
  duration_seconds double precision not null,
  aspect_ratio text not null default '9:16' check (aspect_ratio in ('9:16','1:1','16:9')),
  status text not null default 'draft' check (status in ('draft','rendering','ready','failed')),
  storage_path text,
  thumbnail_path text,
  subtitle_settings jsonb not null default '{}'::jsonb,
  caption_text text,
  virality_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_clips_user on public.generated_clips(user_id, created_at desc);
create index if not exists idx_clips_project on public.generated_clips(project_id);

create table if not exists public.clip_captions (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.generated_clips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  content text not null,
  language text not null default 'id',
  provider text not null default 'demo',
  brand_voice_used boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_captions_clip on public.clip_captions(clip_id, kind);

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.generated_clips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null,
  caption text not null,
  hashtags text,
  status text not null default 'draft' check (status in ('draft','scheduled','published')),
  scheduled_for timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_social_posts_user on public.social_posts(user_id, created_at desc);

create table if not exists public.brand_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  logo_path text,
  primary_color text not null default '#7C3AED',
  secondary_color text not null default '#4F46E5',
  accent_color text not null default '#2563EB',
  font_family text not null default 'Arial',
  subtitle_preset text not null default 'modern',
  subtitle_settings jsonb,
  intro_path text,
  outro_path text,
  brand_voice_sample text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_brand_templates_user on public.brand_templates(user_id);

create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  clip_id uuid references public.generated_clips(id) on delete cascade,
  type text not null check (type in ('analyze','render','captions')),
  status text not null default 'queued' check (status in ('queued','running','completed','failed','canceled')),
  stage text not null default 'menunggu',
  progress integer not null default 0,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  payload jsonb,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists idx_jobs_status on public.processing_jobs(status, created_at);
create index if not exists idx_jobs_project on public.processing_jobs(project_id, created_at desc);
create index if not exists idx_jobs_user on public.processing_jobs(user_id, created_at desc);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  message text not null,
  project_id uuid references public.projects(id) on delete set null,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_activity_user on public.activity_log(user_id, created_at desc);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['profiles','projects','generated_clips','brand_templates'] loop
    execute format('drop trigger if exists trg_%s_updated on public.%I', t, t);
    execute format('create trigger trg_%s_updated before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Bootstrap the single owner profile when the Supabase user is created.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security — owner-only access to everything.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.source_videos enable row level security;
alter table public.transcripts enable row level security;
alter table public.speakers enable row level security;
alter table public.detected_moments enable row level security;
alter table public.generated_clips enable row level security;
alter table public.clip_captions enable row level security;
alter table public.social_posts enable row level security;
alter table public.brand_templates enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.activity_log enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (auth.uid() = user_id);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'projects','source_videos','transcripts','speakers','detected_moments',
    'generated_clips','clip_captions','social_posts','brand_templates',
    'processing_jobs','activity_log'
  ] loop
    execute format('drop policy if exists %I_owner_select on public.%I', t, t);
    execute format('create policy %I_owner_select on public.%I for select using (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists %I_owner_insert on public.%I', t, t);
    execute format('create policy %I_owner_insert on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists %I_owner_update on public.%I', t, t);
    execute format('create policy %I_owner_update on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('drop policy if exists %I_owner_delete on public.%I', t, t);
    execute format('create policy %I_owner_delete on public.%I for delete using (auth.uid() = user_id)', t, t);
  end loop;
end $$;

-- app_settings intentionally has no policies: service role only.

-- ---------------------------------------------------------------------------
-- Private storage bucket + owner-only policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('clipgenius', 'clipgenius', false)
on conflict (id) do nothing;

drop policy if exists clipgenius_read on storage.objects;
create policy clipgenius_read on storage.objects for select
  using (bucket_id = 'clipgenius' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists clipgenius_write on storage.objects;
create policy clipgenius_write on storage.objects for insert
  with check (bucket_id = 'clipgenius' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists clipgenius_delete on storage.objects;
create policy clipgenius_delete on storage.objects for delete
  using (bucket_id = 'clipgenius' and (storage.foldername(name))[1] = auth.uid()::text);
