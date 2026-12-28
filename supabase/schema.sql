-- Ajaia Docs schema. Apply once in the Supabase SQL editor (or via MCP/CLI).
-- All access goes through the Next.js server using the secret key.
-- RLS is enabled with NO policies, so the public Data API cannot read or write these tables.

create table if not exists public.users (
  id uuid primary key,
  name text not null,
  email text not null unique,
  avatar_color text not null
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  title text not null default 'Untitled document' check (char_length(title) between 1 and 200),
  content text not null default '',
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists documents_owner_id_idx on public.documents(owner_id);

create table if not exists public.document_shares (
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  primary key (document_id, user_id)
);

create index if not exists document_shares_user_id_idx on public.document_shares(user_id);

alter table public.users enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;
