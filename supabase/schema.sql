-- Run this in the Supabase SQL editor.
-- The API uses the service role key, which bypasses row level security.
-- Enabling RLS with no policies keeps the anon key from reading groups.

create extension if not exists pgcrypto;

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  edit_token_hash text not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

alter table groups add column if not exists closed_at timestamptz;

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id) on delete cascade,
  edit_token_hash text not null,
  display_name text not null,
  answers jsonb not null,
  captions jsonb not null,
  photo_paths jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists cards_group_created_idx on cards (group_id, created_at);

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

alter table groups add column if not exists owner_id uuid references accounts (id);
alter table groups add column if not exists highlight jsonb;
create index if not exists groups_owner_idx on groups (owner_id);

alter table groups enable row level security;
alter table cards enable row level security;
alter table accounts enable row level security;

insert into storage.buckets (id, name, public)
values ('card-photos', 'card-photos', false)
on conflict (id) do update set public = false;
