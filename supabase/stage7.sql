-- CallDesk Stage 7: team members, work assignments, pay.
-- Run this AFTER setup.sql. Paste it into Supabase, SQL Editor, New query, then click Run.
-- It is safe to run more than once.

-- ============================================================
-- 1. More details on each account
-- ============================================================
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists joined_at timestamptz not null default now();

-- Admin and manager can see the team list. Members only see themselves.
drop policy if exists "admin reads all profiles" on public.profiles;
drop policy if exists "staff reads all profiles" on public.profiles;
create policy "staff reads all profiles" on public.profiles
  for select using (public.is_staff());

-- The admin edits a team member's details here. Roles can only be member or manager.
create or replace function public.admin_update_profile(
  p_id uuid, p_full_name text, p_phone text, p_joined_at timestamptz, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_role is not null and p_role not in ('member', 'manager') then
    raise exception 'role must be member or manager';
  end if;
  update public.profiles
     set full_name = coalesce(p_full_name, full_name),
         phone = coalesce(p_phone, phone),
         joined_at = coalesce(p_joined_at, joined_at),
         role = case when id = auth.uid() or role = 'admin' then role else coalesce(p_role, role) end
   where id = p_id;
end;
$$;

-- Turn an account off or on. An account that is off is blocked at once on every device.
create or replace function public.admin_set_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_id = auth.uid() then raise exception 'you cannot turn off your own account'; end if;
  update public.profiles
     set active = p_active,
         active_sessions = case when p_active then active_sessions else '{}' end
   where id = p_id and role <> 'admin';
end;
$$;

-- ============================================================
-- 2. Work given to team members
-- ============================================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid,
  title text not null check (length(trim(title)) > 0),
  details text not null default '',
  deadline timestamptz,
  pay_amount numeric(12, 2) not null default 0 check (pay_amount >= 0),
  currency text not null default 'PKR',
  status text not null default 'assigned' check (status in ('assigned', 'submitted', 'verified', 'unverified')),
  admin_note text not null default '',
  assigned_at timestamptz not null default now(),
  submitted_at timestamptz,
  verified_at timestamptz,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_member_idx on public.tasks (member_id);

alter table public.tasks enable row level security;

drop policy if exists "staff read tasks" on public.tasks;
create policy "staff read tasks" on public.tasks for select using (public.is_staff());
drop policy if exists "staff add tasks" on public.tasks;
create policy "staff add tasks" on public.tasks for insert with check (public.is_staff());
drop policy if exists "staff change tasks" on public.tasks;
create policy "staff change tasks" on public.tasks for update using (public.is_staff()) with check (public.is_staff());
-- Verified work can never be deleted: it counts toward pay.
drop policy if exists "staff remove open tasks" on public.tasks;
create policy "staff remove open tasks" on public.tasks for delete using (public.is_staff() and status <> 'verified');
-- A member sees only their own tasks, and only on their current device.
drop policy if exists "member reads own tasks" on public.tasks;
create policy "member reads own tasks" on public.tasks
  for select using (member_id = auth.uid() and public.session_ok());

-- The member taps "I sent my work".
create or replace function public.submit_task(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.session_ok() then raise exception 'not allowed'; end if;
  update public.tasks
     set status = 'submitted', submitted_at = now(), updated_at = now()
   where id = p_id and member_id = auth.uid() and status in ('assigned', 'unverified');
  if not found then raise exception 'this task cannot be submitted'; end if;
end;
$$;

-- Admin or manager marks the work Verified or Unverified. Only Verified work earns pay.
create or replace function public.review_task(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then raise exception 'not allowed'; end if;
  if p_status not in ('verified', 'unverified') then raise exception 'status must be verified or unverified'; end if;
  update public.tasks
     set status = p_status,
         admin_note = coalesce(p_note, ''),
         verified_at = case when p_status = 'verified' then now() else null end,
         updated_at = now()
   where id = p_id;
end;
$$;

-- ============================================================
-- 3. Money paid out to team members (admin only)
-- ============================================================
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'PKR',
  paid_at timestamptz not null default now(),
  method text not null default '',
  note text not null default '',
  created_by uuid default auth.uid()
);
create index if not exists payouts_member_idx on public.payouts (member_id);

alter table public.payouts enable row level security;

drop policy if exists "admin manages payouts" on public.payouts;
create policy "admin manages payouts" on public.payouts
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "member reads own payouts" on public.payouts;
create policy "member reads own payouts" on public.payouts
  for select using (member_id = auth.uid() and public.session_ok());

-- ============================================================
-- 4. Lock the doors
-- ============================================================
revoke all on public.tasks, public.payouts from anon;
revoke execute on function public.admin_update_profile(uuid, text, text, timestamptz, text) from public, anon;
revoke execute on function public.admin_set_active(uuid, boolean) from public, anon;
revoke execute on function public.submit_task(uuid) from public, anon;
revoke execute on function public.review_task(uuid, text, text) from public, anon;
grant execute on function public.admin_update_profile(uuid, text, text, timestamptz, text) to authenticated;
grant execute on function public.admin_set_active(uuid, boolean) to authenticated;
grant execute on function public.submit_task(uuid) to authenticated;
grant execute on function public.review_task(uuid, text, text) to authenticated;
