-- Rate My Pic database setup. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Member',
  username text unique,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text,
  slug text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  rater_id uuid not null references public.profiles(id) on delete cascade,
  score int not null check (score between 1 and 10),
  created_at timestamptz not null default now(),
  unique(photo_id, rater_id)
);
create index if not exists photos_user_id_idx on public.photos(user_id);
create index if not exists ratings_photo_id_idx on public.ratings(photo_id);
create index if not exists ratings_rater_id_idx on public.ratings(rater_id);

alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.ratings enable row level security;

create policy "Profiles are publicly viewable" on public.profiles for select using (true);
create policy "Users can create own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Photos are publicly viewable" on public.photos for select using (true);
create policy "Authenticated users can upload own photos" on public.photos for insert to authenticated with check (auth.uid() = user_id);
create policy "Owners can delete own photos" on public.photos for delete using (auth.uid() = user_id);

-- Voter identities/scores are visible only to the photo owner, the voter, and admins.
create policy "Private ratings visible to owner voter or admin" on public.ratings for select to authenticated
using (
  auth.uid() = rater_id
  or auth.uid() = (select user_id from public.photos where id = photo_id)
  or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Authenticated users can rate as themselves" on public.ratings for insert to authenticated
with check (auth.uid() = rater_id and rater_id <> (select user_id from public.photos where id = photo_id));
create policy "Users can update their own rating" on public.ratings for update to authenticated
using (auth.uid() = rater_id)
with check (auth.uid() = rater_id and score between 1 and 10);

-- Public summary exposes only count and average, never voter identities or individual scores.
create or replace function public.get_photo_rating_summary(photo_uuid uuid)
returns table (rating_count bigint, average_score numeric)
language sql stable security definer
set search_path = public
as $$
  select count(*)::bigint, round(coalesce(avg(score), 0)::numeric, 1)
  from public.ratings where photo_id = photo_uuid;
$$;
grant execute on function public.get_photo_rating_summary(uuid) to anon, authenticated;

-- Admins can read aggregate records for the admin dashboard.
create policy "Admins can view all profiles" on public.profiles for select to authenticated
using (auth.uid() = id or exists (select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'admin'));
create policy "Admins can view all photos" on public.photos for select to authenticated
using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "Public can view photo files" on storage.objects for select using (bucket_id = 'photos');
create policy "Users can upload into their own folder" on storage.objects for insert to authenticated
with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- After creating your account, promote it to admin by replacing the email below:
-- update public.profiles p set role = 'admin'
-- from auth.users u where p.id = u.id and u.email = 'YOUR_ADMIN_EMAIL';
