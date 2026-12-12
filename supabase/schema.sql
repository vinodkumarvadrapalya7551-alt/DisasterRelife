-- PS06 Flood-Safe Shelter Navigator — Database Schema & Atomic RPCs
-- Run in Supabase SQL Editor (1 of 3)

create extension if not exists pgcrypto;

-- 1. Staff Profiles (linked to auth.users; created manually by team, no public staff sign-up)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('verifier', 'shelter_admin')),
  shelter_id uuid
);

-- 2. Shelters
create table if not exists public.shelters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  node_id text not null,
  lat float8 not null,
  lng float8 not null,
  beds_total int not null check (beds_total >= 0),
  beds_used int not null default 0 check (beds_used between 0 and beds_total),
  food_packets int not null default 0 check (food_packets >= 0),
  medical_kits int not null default 0 check (medical_kits >= 0),
  is_open boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. Hazards (client-generated UUID prevents duplicate outbox retries)
create table if not exists public.hazards (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('waterlogging', 'blocked_bridge', 'power_line', 'other')),
  severity text not null check (severity in ('low', 'medium', 'high')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cleared')),
  edge_id text,
  lat float8 not null,
  lng float8 not null,
  note text,
  reported_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- 4. Emergency Contacts (synthetic / official reference numbers)
create table if not exists public.contacts (
  id serial primary key,
  name text not null,
  phone text not null
);

-- 5. Audit Log (records every verifier review and shelter stock/bed update)
create table if not exists public.audit_log (
  id bigserial primary key,
  actor uuid,
  action text not null,
  target uuid,
  at timestamptz not null default now()
);

-- Add foreign key from profiles.shelter_id -> shelters.id cleanly
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_shelter_id_fkey'
  ) then
    alter table public.profiles
      add constraint profiles_shelter_id_fkey
      foreign key (shelter_id) references public.shelters(id) on delete set null;
  end if;
end $$;

-- Rate-limit citizen hazard reports (max 8 reports per user in 10 minutes)
create or replace function public.enforce_hazard_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count int;
begin
  if new.reported_by is not null then
    select count(*) into recent_count
    from public.hazards
    where reported_by = new.reported_by
      and created_at > now() - interval '10 minutes';

    if recent_count >= 8 then
      raise exception 'Rate limit exceeded: too many hazard reports in 10 minutes';
    end if;
  end if;
  -- Always force client-inserted hazards to pending regardless of payload
  new.status := 'pending';
  return new;
end;
$$;

drop trigger if exists trg_hazard_rate_limit on public.hazards;
create trigger trg_hazard_rate_limit
  before insert on public.hazards
  for each row
  execute function public.enforce_hazard_rate_limit();

-- RPC 1: Verifier reviews a hazard report (confirm, reject, or clear)
create or replace function public.review_hazard(
  p_id uuid,
  p_status text,
  p_severity text,
  p_edge_id text
)
returns public.hazards
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text;
  updated_row public.hazards;
begin
  select role into caller_role
  from public.profiles
  where id = auth.uid();

  if caller_role is distinct from 'verifier' then
    raise exception 'Permission denied: verifier role required';
  end if;

  if p_status not in ('confirmed', 'rejected', 'cleared') then
    raise exception 'Invalid status: %', p_status;
  end if;

  if p_severity not in ('low', 'medium', 'high') then
    raise exception 'Invalid severity: %', p_severity;
  end if;

  update public.hazards
  set
    status = p_status,
    severity = p_severity,
    edge_id = p_edge_id
  where id = p_id
  returning * into updated_row;

  if updated_row.id is null then
    raise exception 'Hazard not found: %', p_id;
  end if;

  insert into public.audit_log (actor, action, target)
  values (auth.uid(), 'review_hazard:' || p_status || ':' || p_severity, p_id);

  return updated_row;
end;
$$;

-- RPC 2: Atomic bed occupancy update for a shelter admin (prevents over-booking & race conditions)
create or replace function public.change_beds(
  p_shelter_id uuid,
  p_delta int
)
returns public.shelters
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_profile public.profiles;
  updated_shelter public.shelters;
begin
  select * into caller_profile
  from public.profiles
  where id = auth.uid();

  if caller_profile.id is null
     or caller_profile.role <> 'shelter_admin'
     or caller_profile.shelter_id <> p_shelter_id then
    raise exception 'Permission denied: not assigned admin for this shelter';
  end if;

  update public.shelters
  set
    beds_used = beds_used + p_delta,
    updated_at = now()
  where id = p_shelter_id
    and beds_used + p_delta >= 0
    and beds_used + p_delta <= beds_total
  returning * into updated_shelter;

  if updated_shelter.id is null then
    raise exception 'Cannot update beds: out of valid range (0..beds_total) or shelter missing';
  end if;

  insert into public.audit_log (actor, action, target)
  values (auth.uid(), 'change_beds:' || p_delta::text, p_shelter_id);

  return updated_shelter;
end;
$$;

-- RPC 3: Update food stock, medical kits, and open/closed status for a shelter admin
create or replace function public.update_stock(
  p_shelter_id uuid,
  p_food_packets int,
  p_medical_kits int,
  p_is_open boolean
)
returns public.shelters
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_profile public.profiles;
  updated_shelter public.shelters;
begin
  select * into caller_profile
  from public.profiles
  where id = auth.uid();

  if caller_profile.id is null
     or caller_profile.role <> 'shelter_admin'
     or caller_profile.shelter_id <> p_shelter_id then
    raise exception 'Permission denied: not assigned admin for this shelter';
  end if;

  if p_food_packets < 0 or p_medical_kits < 0 then
    raise exception 'Stock counts cannot be negative';
  end if;

  update public.shelters
  set
    food_packets = p_food_packets,
    medical_kits = p_medical_kits,
    is_open = p_is_open,
    updated_at = now()
  where id = p_shelter_id
  returning * into updated_shelter;

  if updated_shelter.id is null then
    raise exception 'Shelter not found: %', p_shelter_id;
  end if;

  insert into public.audit_log (actor, action, target)
  values (
    auth.uid(),
    'update_stock:open=' || p_is_open::text || ',food=' || p_food_packets::text || ',med=' || p_medical_kits::text,
    p_shelter_id
  );

  return updated_shelter;
end;
$$;

-- Enable Supabase Realtime on shelters and hazards
alter publication supabase_realtime add table public.shelters;
alter publication supabase_realtime add table public.hazards;
