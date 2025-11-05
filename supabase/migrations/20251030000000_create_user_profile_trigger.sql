-- Migration: create user profile table, policies, and trigger
-- Description: Sets up the user_profile table with proper constraints,
-- RLS policies, and a trigger to automatically create profiles when users
-- are created in auth.users.

-- Start transaction to ensure all changes are atomic
begin;

-- Create the user_profile table if it doesn't exist
create table if not exists public.user_profile (
  id text primary key references auth.users(id) on delete cascade,
  name text not null,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_profile is
  'Stores user profile information, automatically created when users sign up';

-- Index on name for search/sort operations (optional, remove if unused)
create index if not exists idx_user_profile_name on public.user_profile (name);

-- Enable Row Level Security
alter table public.user_profile enable row level security;

-- RLS Policies:
-- 1. Anyone can view public profiles
create policy "Profiles are viewable by everyone"
  on public.user_profile
  for select
  to authenticated, anon
  using (true);

-- 2. Users can update their own profiles
create policy "Users can update own profile"
  on public.user_profile
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Function to keep updated_at current
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Trigger for updated_at
create trigger update_user_profile_updated_at
  before update on public.user_profile
  for each row
  execute function public.handle_updated_at();

-- Remove existing auth trigger/function if present
drop trigger if exists create_profile_on_auth_user on auth.users;
drop function if exists public.create_user_profile_from_auth();

-- Create improved trigger function with better metadata handling
create or replace function public.create_user_profile_from_auth()
returns trigger
language plpgsql
-- Use security definer since we need to access auth.users and insert into public schema
security definer
set search_path = ''
as $$
declare
  profile_name text;
  profile_image text;
begin
  -- Extract name with fallbacks, checking various OAuth provider formats
  profile_name := coalesce(
    -- Direct metadata fields
    nullif(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'name', ''),
    -- OAuth provider-specific fields
    nullif(new.raw_user_meta_data->>'preferred_username', ''),
    nullif(new.raw_user_meta_data->>'username', ''),
    -- Email fallback (remove @domain)
    split_part(new.email, '@', 1),
    'Anonymous User'
  );

  -- Extract avatar URL with provider-specific fallbacks
  profile_image := coalesce(
    nullif(new.raw_user_meta_data->>'avatar_url', ''),
    nullif(new.raw_user_meta_data->>'picture', ''),
    nullif(new.raw_user_meta_data->>'avatar', '')
  );

  -- Insert profile, handling conflicts gracefully
  insert into public.user_profile (id, name, image_url, created_at)
  values (
    new.id,
    profile_name,
    profile_image,
    coalesce(new.created_at, now())
  )
  on conflict (id) do update set
    -- Update if profile exists but was created by a different method
    name = excluded.name,
    image_url = coalesce(excluded.image_url, public.user_profile.image_url),
    updated_at = now()
  where
    -- Only update if we have new information
    public.user_profile.name != excluded.name
    or (public.user_profile.image_url is null and excluded.image_url is not null);

  return new;
end;
$$;

-- Create trigger that runs after insert on auth.users
create trigger create_profile_on_auth_user
  after insert on auth.users
  for each row
  execute function public.create_user_profile_from_auth();

-- Create profiles for any existing users that don't have one
insert into public.user_profile (id, name, image_url, created_at)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(u.raw_user_meta_data->>'name', ''),
    nullif(u.raw_user_meta_data->>'preferred_username', ''),
    nullif(u.raw_user_meta_data->>'username', ''),
    split_part(u.email, '@', 1),
    'Anonymous User'
  ),
  coalesce(
    nullif(u.raw_user_meta_data->>'avatar_url', ''),
    nullif(u.raw_user_meta_data->>'picture', ''),
    nullif(u.raw_user_meta_data->>'avatar', '')
  ),
  u.created_at
from auth.users u
left join public.user_profile p on p.id = u.id
where p.id is null;

commit;
