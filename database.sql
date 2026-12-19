
-- ROSE APPLICATION DATABASE
-- Run this script in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- Automatically create a profile for each authenticated user.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'ROSE User',
  birth_year integer,
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Assign usernames automatically in order: Love_1, Love_2...
create sequence if not exists public.rose_username_seq start 1;

create or replace function public.create_rose_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_username text;
begin
  next_username := 'Love_' || nextval('public.rose_username_seq');

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    next_username,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      'ROSE User'
    )
  );

  return new;
end;
$$;

drop trigger if exists on_rose_user_created on auth.users;

create trigger on_rose_user_created
after insert on auth.users
for each row execute function public.create_rose_profile();

-- Friend requests and friendships.
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique(sender_id, receiver_id),
  check (sender_id <> receiver_id)
);

-- Text, image, video and voice messages.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  message_type text not null default 'text'
    check (message_type in ('text', 'image', 'video', 'voice')),
  content text,
  media_url text,
  created_at timestamptz not null default now(),
  is_read boolean not null default false,
  check (sender_id <> receiver_id)
);

create index if not exists messages_sender_receiver_time
on public.messages(sender_id, receiver_id, created_at);

create index if not exists messages_receiver_sender_time
on public.messages(receiver_id, sender_id, created_at);

-- Video status.
create table if not exists public.statuses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_url text not null,
  caption text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists statuses_expiry
on public.statuses(expires_at);

-- Enable Row Level Security.
alter table public.profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.messages enable row level security;
alter table public.statuses enable row level security;

-- Profiles: authenticated users can read profiles.
drop policy if exists "Authenticated users can read profiles" on public.profiles;
create policy "Authenticated users can read profiles"
on public.profiles for select
to authenticated
using (true);

-- Users can update only their own profile.
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Users can send friend requests as themselves.
drop policy if exists "Users send friend requests" on public.friend_requests;
create policy "Users send friend requests"
on public.friend_requests for insert
to authenticated
with check (auth.uid() = sender_id);

-- Participants can read their requests.
drop policy if exists "Participants read friend requests" on public.friend_requests;
create policy "Participants read friend requests"
on public.friend_requests for select
to authenticated
using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- Receiver can respond to a request.
drop policy if exists "Receiver responds to request" on public.friend_requests;
create policy "Receiver responds to request"
on public.friend_requests for update
to authenticated
using (auth.uid() = receiver_id)
with check (auth.uid() = receiver_id);

-- Only message participants can read messages.
drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages"
on public.messages for select
to authenticated
using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- A user can send messages only as themselves.
drop policy if exists "Users send messages" on public.messages;
create policy "Users send messages"
on public.messages for insert
to authenticated
with check (auth.uid() = sender_id);

-- A receiver can mark their messages as read.
drop policy if exists "Receiver marks messages read" on public.messages;
create policy "Receiver marks messages read"
on public.messages for update
to authenticated
using (auth.uid() = receiver_id)
with check (auth.uid() = receiver_id);

-- Statuses can be read by signed-in users.
drop policy if exists "Authenticated users read statuses" on public.statuses;
create policy "Authenticated users read statuses"
on public.statuses for select
to authenticated
using (expires_at > now());

-- Users can create and delete only their own statuses.
drop policy if exists "Users create statuses" on public.statuses;
create policy "Users create statuses"
on public.statuses for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users delete own statuses" on public.statuses;
create policy "Users delete own statuses"
on public.statuses for delete
to authenticated
using (auth.uid() = user_id);

-- Realtime support for live messages.
alter table public.messages replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
