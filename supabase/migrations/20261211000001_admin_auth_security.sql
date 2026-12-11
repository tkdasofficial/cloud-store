-- Cloud Store (HEAVEN) Initial Admin Account & Mandatory 2FA Security Schema

-- 1. Enforce mandatory 2FA flag on profiles for admin accounts
alter table public.profiles
  add column if not exists admin_2fa_required boolean not null default true;

alter table public.profiles
  drop constraint if exists profiles_admin_requires_2fa;

alter table public.profiles
  add constraint profiles_admin_requires_2fa
  check (role <> 'admin' or admin_2fa_required = true);

-- Demote any non-authorized email if previously seeded
update public.profiles
set role = 'user'
where role = 'admin'
  and lower(email) <> 'tusharkantidasofficial@gmail.com';

-- 2. Restrict profile role/email/2FA mutations from client JWTs
create or replace function public.prevent_client_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.role is distinct from old.role
       or lower(new.email) is distinct from lower(old.email)
       or new.admin_2fa_required is distinct from old.admin_2fa_required then
      raise exception 'Unauthorized modification of protected account attributes';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_client_role_escalation on public.profiles;
create trigger trg_prevent_client_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_client_role_escalation();

-- 3. Update handle_new_user() so ONLY tusharkantidasofficial@gmail.com receives initial admin role
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
  user_name text;
begin
  if lower(coalesce(new.email, '')) = 'tusharkantidasofficial@gmail.com' then
    assigned_role := 'admin';
  else
    assigned_role := 'user';
  end if;

  user_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'member'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, role, verified, admin_2fa_required, created_at)
  values (
    new.id,
    user_name,
    lower(coalesce(new.email, '')),
    assigned_role,
    new.email_confirmed_at is not null,
    true,
    coalesce(new.created_at, now())
  )
  on conflict (id) do update
    set email = lower(excluded.email),
        role = case
          when lower(excluded.email) = 'tusharkantidasofficial@gmail.com' then 'admin'
          else public.profiles.role
        end,
        full_name = case
          when excluded.full_name <> '' then excluded.full_name
          else public.profiles.full_name
        end,
        verified = excluded.verified,
        admin_2fa_required = true;

  return new;
end;
$$;

-- 4. Server-only Admin 8-digit OTP Challenges (never exposed to anon/authenticated clients)
create table if not exists public.admin_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  resend_available_at timestamptz not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_otp_challenges_user_created
  on public.admin_otp_challenges (user_id, created_at desc);

alter table public.admin_otp_challenges enable row level security;
revoke all on public.admin_otp_challenges from anon, authenticated;

-- 5. Server-only Verified Admin Sessions (linked to Supabase JWT session_id claim)
create table if not exists public.admin_verified_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index if not exists idx_admin_verified_sessions_user
  on public.admin_verified_sessions (user_id, expires_at desc);

alter table public.admin_verified_sessions enable row level security;
revoke all on public.admin_verified_sessions from anon, authenticated;

-- 6. Strengthen is_admin() so RLS denies all Admin data until 2FA OTP succeeds for current session
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and lower(p.email) = 'tusharkantidasofficial@gmail.com'
      and p.admin_2fa_required = true
  )
  and coalesce(auth.jwt() ->> 'session_id', '') <> ''
  and exists (
    select 1
    from public.admin_verified_sessions s
    where s.user_id = auth.uid()
      and s.session_id = (auth.jwt() ->> 'session_id')
      and s.revoked_at is null
      and s.expires_at > now()
  );
$$;

create or replace function public.is_admin_session_verified()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin();
$$;

grant execute on function public.is_admin_session_verified() to authenticated;

-- Prevent accidental self-deletion of the primary Admin account
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Primary administrator account cannot be self-deleted';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
