-- Replace OWNER_UUID with the UUID of your one authorized Supabase Auth user.
begin;
create table public.business_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 160),
  body text not null check (char_length(trim(body)) between 1 and 20000),
  created_at timestamptz not null default now(),
  revision bigint not null default 1
);
alter table public.business_notes enable row level security;
revoke all on public.business_notes from public, anon, authenticated;
grant select, delete on public.business_notes to authenticated;
grant insert (title, body), update (title, body, revision) on public.business_notes to authenticated;
create policy owner_only on public.business_notes for all to authenticated
using ((select auth.uid()) = 'OWNER_UUID'::uuid)
with check ((select auth.uid()) = 'OWNER_UUID'::uuid);
commit;
