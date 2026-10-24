-- CallDesk Stage 6: database setup for Supabase.
-- Paste this whole file into Supabase, SQL Editor, New query, then click Run.
-- It is safe to run more than once.

-- ============================================================
-- 1. Accounts: who each person is, their role, and their active device
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  role text not null default 'member' check (role in ('admin', 'manager', 'member')),
  active boolean not null default true,
  allow_two_devices boolean not null default false,
  active_sessions uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Every new account starts as a plain member. Only the admin email below becomes admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (
    new.id,
    new.email,
    case when lower(new.email) = 'zain7560zain@gmail.com' then 'admin' else 'member' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist
insert into public.profiles (id, email, role)
select id, email, case when lower(email) = 'zain7560zain@gmail.com' then 'admin' else 'member' end
from auth.users
on conflict (id) do nothing;

update public.profiles set role = 'admin' where lower(email) = 'zain7560zain@gmail.com';

-- ============================================================
-- 2. Helper checks used by the security rules
-- ============================================================
create or replace function public.current_session()
returns uuid
language sql
stable
as $$ select nullif(auth.jwt() ->> 'session_id', '')::uuid $$;

-- True only when this login is the account's current device and the account is active.
create or replace function public.session_ok()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.active and public.current_session() = any (p.active_sessions)
     from public.profiles p
     where p.id = auth.uid()),
    false)
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.role in ('admin', 'manager') from public.profiles p where p.id = auth.uid()),
    false) and public.session_ok()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.role = 'admin' from public.profiles p where p.id = auth.uid()),
    false) and public.session_ok()
$$;

-- People can read their own profile (even when kicked out, so the app can tell them why).
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "admin reads all profiles" on public.profiles;
create policy "admin reads all profiles" on public.profiles
  for select using (public.is_admin());

-- No insert, update or delete rules: nobody can change a profile from the app directly.

-- ============================================================
-- 3. One device at a time
-- ============================================================
-- Called right after every login. The newest login becomes the active device.
-- Accounts with allow_two_devices keep the 2 newest logins.
create or replace function public.claim_session()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := public.current_session();
  n integer;
begin
  if auth.uid() is null or sid is null then
    raise exception 'not signed in';
  end if;

  select case when allow_two_devices then 2 else 1 end
    into n
    from public.profiles
   where id = auth.uid() and active;

  if n is null then
    raise exception 'account disabled';
  end if;

  update public.profiles
     set active_sessions = (array_prepend(sid, array_remove(active_sessions, sid)))[1:n]
   where id = auth.uid();
end;
$$;

-- The admin can switch their own account between 1 and 2 devices.
create or replace function public.set_allow_two_devices(p_value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  update public.profiles set allow_two_devices = p_value where id = auth.uid();
end;
$$;

-- ============================================================
-- 4. Business data: leads, calls, meetings, projects, payments, invoices, settings
-- ============================================================
create sequence if not exists public.records_seq;

create table if not exists public.records (
  id uuid primary key,
  kind text not null check (kind in ('lead', 'call', 'meeting', 'project', 'payment', 'invoice', 'setting')),
  data jsonb not null,
  version integer not null default 1,
  updated_at bigint not null default 0,
  seq bigint not null default nextval('public.records_seq'),
  updated_by uuid default auth.uid()
);

create index if not exists records_seq_idx on public.records (seq);
create index if not exists records_kind_idx on public.records (kind);

-- Every change gets the next sequence number. Devices use it to ask "what changed since I last looked?".
create or replace function public.records_touch()
returns trigger
language plpgsql
as $$
begin
  new.seq := nextval('public.records_seq');
  return new;
end;
$$;

drop trigger if exists records_touch on public.records;
create trigger records_touch
  before insert or update on public.records
  for each row execute function public.records_touch();

alter table public.records enable row level security;

drop policy if exists "staff read" on public.records;
create policy "staff read" on public.records
  for select using (public.is_staff());

drop policy if exists "staff insert" on public.records;
create policy "staff insert" on public.records
  for insert with check (public.is_staff());

drop policy if exists "staff update" on public.records;
create policy "staff update" on public.records
  for update using (public.is_staff()) with check (public.is_staff());

-- There is no delete rule on purpose: records are only ever marked deleted.

-- Saves one record safely.
--   p_base is the version this device last saw (0 for a new record).
--   Sending the same record twice never makes a duplicate.
--   If someone else changed it in the meantime, nothing is overwritten and the
--   server's copy is returned so the app can show the conflict.
create or replace function public.push_record(p_id uuid, p_kind text, p_data jsonb, p_base integer)
returns jsonb
language plpgsql
security invoker
as $$
declare
  cur public.records;
  new_updated bigint := coalesce((p_data ->> 'updatedAt')::bigint, 0);
begin
  if not public.is_staff() then
    raise exception 'not allowed';
  end if;

  select * into cur from public.records where id = p_id for update;

  if not found then
    insert into public.records (id, kind, data, version, updated_at)
    values (p_id, p_kind, p_data, 1, new_updated);
    return jsonb_build_object('status', 'ok', 'version', 1);
  end if;

  if cur.data = p_data then
    return jsonb_build_object('status', 'ok', 'version', cur.version);
  end if;

  if cur.version = p_base then
    update public.records
       set data = p_data, version = cur.version + 1, updated_at = new_updated, updated_by = auth.uid()
     where id = p_id
     returning * into cur;
    return jsonb_build_object('status', 'ok', 'version', cur.version);
  end if;

  return jsonb_build_object('status', 'conflict', 'version', cur.version, 'data', cur.data);
end;
$$;

-- ============================================================
-- 5. Lock the doors: only signed-in users may call these
-- ============================================================
revoke all on public.profiles, public.records from anon;
revoke execute on function public.claim_session() from public, anon;
revoke execute on function public.set_allow_two_devices(boolean) from public, anon;
revoke execute on function public.push_record(uuid, text, jsonb, integer) from public, anon;
grant execute on function public.claim_session() to authenticated;
grant execute on function public.set_allow_two_devices(boolean) to authenticated;
grant execute on function public.push_record(uuid, text, jsonb, integer) to authenticated;
