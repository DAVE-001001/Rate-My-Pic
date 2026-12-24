-- RATE MY PIC: ADMIN SYSTEM MIGRATION
-- Safe to run more than once. Does not delete existing users or content.

create extension if not exists pgcrypto;

-- 1. User account management
alter table public.profiles
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  add column if not exists status_reason text;

alter table public.profiles
  add column if not exists status_updated_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_account_status_check;

alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('active', 'suspended', 'banned'));

-- 2. Photo moderation
alter table public.photos
  add column if not exists moderation_status text not null default 'approved';

alter table public.photos
  add column if not exists moderation_reason text;

alter table public.photos
  drop constraint if exists photos_moderation_status_check;

alter table public.photos
  add constraint photos_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected', 'removed'));

-- 3. User reports and complaints
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  photo_id uuid references public.photos(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete cascade,
  category text not null,
  description text not null,
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Platform settings
create table if not exists public.platform_settings (
  id text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, value)
values
  ('platform', '{"platform_name":"Rate My Pic","maintenance_mode":false}'::jsonb),
  ('moderation', '{"photo_review_required":false}'::jsonb),
  ('competitions', '{"voting_duration_hours":24}'::jsonb)
on conflict (id) do nothing;

-- 5. Admin activity/audit log
create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists reports_status_idx
  on public.reports(status);

create index if not exists reports_created_at_idx
  on public.reports(created_at desc);

create index if not exists admin_logs_created_at_idx
  on public.admin_logs(created_at desc);

create index if not exists profiles_status_idx
  on public.profiles(account_status);

create index if not exists photos_moderation_status_idx
  on public.photos(moderation_status);

-- 6. Safe admin permission helper.
-- SECURITY DEFINER avoids recursive profile RLS checks.
create or replace function public.is_rate_my_pic_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and account_status = 'active'
  );
$$;

revoke all on function public.is_rate_my_pic_admin() from public;
grant execute on function public.is_rate_my_pic_admin()
  to authenticated;

-- 7. Enable row-level security
alter table public.reports enable row level security;
alter table public.platform_settings enable row level security;
alter table public.admin_logs enable row level security;

-- 8. Reports policies
drop policy if exists "Users can submit reports" on public.reports;
create policy "Users can submit reports"
on public.reports
for insert to authenticated
with check (reporter_id = auth.uid());

drop policy if exists "Admins can manage reports" on public.reports;
create policy "Admins can manage reports"
on public.reports
for all to authenticated
using (public.is_rate_my_pic_admin())
with check (public.is_rate_my_pic_admin());

-- 9. Platform settings policies
drop policy if exists "Admins can manage platform settings"
on public.platform_settings;

create policy "Admins can manage platform settings"
on public.platform_settings
for all to authenticated
using (public.is_rate_my_pic_admin())
with check (public.is_rate_my_pic_admin());

-- 10. Admin logs policies
drop policy if exists "Admins can view admin logs" on public.admin_logs;
create policy "Admins can view admin logs"
on public.admin_logs
for select to authenticated
using (public.is_rate_my_pic_admin());

drop policy if exists "Admins can create admin logs" on public.admin_logs;
create policy "Admins can create admin logs"
on public.admin_logs
for insert to authenticated
with check (
  public.is_rate_my_pic_admin()
  and admin_id = auth.uid()
);

-- 11. Admin access to profiles and photos
drop policy if exists "Admins can manage profiles" on public.profiles;
create policy "Admins can manage profiles"
on public.profiles
for all to authenticated
using (public.is_rate_my_pic_admin())
with check (public.is_rate_my_pic_admin());

drop policy if exists "Admins can manage photos" on public.photos;
create policy "Admins can manage photos"
on public.photos
for all to authenticated
using (public.is_rate_my_pic_admin())
with check (public.is_rate_my_pic_admin());

-- 12. Protect user role and account status from self-promotion.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and auth.uid() = old.id
     and not public.is_rate_my_pic_admin()
     and (
       new.role is distinct from old.role
       or new.account_status is distinct from old.account_status
     )
  then
    raise exception 'You cannot change your own role or account status.';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_privileges_trigger
on public.profiles;

create trigger protect_profile_privileges_trigger
before update on public.profiles
for each row
execute function public.protect_profile_privileges();

-- 13. Verify the initial Super Admin still exists.
select
  p.id,
  p.display_name,
  p.role,
  p.account_status,
  u.email
from public.profiles p
join auth.users u on u.id = p.id
where p.role = 'admin';
