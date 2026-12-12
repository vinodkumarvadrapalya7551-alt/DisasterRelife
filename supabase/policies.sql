-- PS06 Flood-Safe Shelter Navigator — Row Level Security Policies
-- Run in Supabase SQL Editor (2 of 3)

alter table public.profiles enable row level security;
alter table public.shelters enable row level security;
alter table public.hazards enable row level security;
alter table public.contacts enable row level security;
alter table public.audit_log enable row level security;

-- Helper: check if current auth user is a verifier
create or replace function public.is_verifier()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'verifier'
  );
$$;

-- 1. Profiles: users can read only their own profile; no client writes
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

-- 2. Shelters: public read; all writes go through security-definer RPCs
drop policy if exists "shelters_select_all" on public.shelters;
create policy "shelters_select_all"
  on public.shelters for select
  to anon, authenticated
  using (true);

-- 3. Contacts: public read; no client writes
drop policy if exists "contacts_select_all" on public.contacts;
create policy "contacts_select_all"
  on public.contacts for select
  to anon, authenticated
  using (true);

-- 4. Hazards:
--    - Everyone sees confirmed hazards
--    - Reporters see their own pending/rejected/cleared submissions
--    - Verifiers see all hazards
drop policy if exists "hazards_select_visible" on public.hazards;
create policy "hazards_select_visible"
  on public.hazards for select
  to anon, authenticated
  using (
    status = 'confirmed'
    or reported_by = auth.uid()
    or public.is_verifier()
  );

-- Anonymous sign-in (and authenticated users) can insert reports forced to status = 'pending'
drop policy if exists "hazards_insert_pending" on public.hazards;
create policy "hazards_insert_pending"
  on public.hazards for insert
  to authenticated
  with check (
    auth.uid() is not null
    and status = 'pending'
    and (reported_by is null or reported_by = auth.uid())
  );

-- 5. Audit log: verifiers can read audit log; writes only via RPCs
drop policy if exists "audit_log_select_verifier" on public.audit_log;
create policy "audit_log_select_verifier"
  on public.audit_log for select
  to authenticated
  using (public.is_verifier());
