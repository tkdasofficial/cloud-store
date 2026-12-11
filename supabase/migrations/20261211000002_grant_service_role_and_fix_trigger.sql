-- Grant service_role privileges across public schema & fix trigger security invoker check

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all functions in schema public to service_role;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant all privileges on sequences to service_role;
alter default privileges in schema public
  grant all privileges on functions to service_role;

-- Replace prevent_client_role_escalation() as SECURITY INVOKER so current_user reflects the real caller role
create or replace function public.prevent_client_role_escalation()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    if new.role is distinct from old.role
       or lower(new.email) is distinct from lower(old.email)
       or new.admin_2fa_required is distinct from old.admin_2fa_required then
      raise exception 'Unauthorized modification of protected account attributes';
    end if;
  end if;
  return new;
end;
$$;

-- Also lock profiles_update_self_name RLS policy against role, email, or admin_2fa_required changes
drop policy if exists "profiles_update_self_name" on public.profiles;
create policy "profiles_update_self_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and lower(email) = (select lower(p.email) from public.profiles p where p.id = auth.uid())
    and admin_2fa_required = (select p.admin_2fa_required from public.profiles p where p.id = auth.uid())
  );
