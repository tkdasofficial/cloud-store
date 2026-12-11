-- Cloud Store (HEAVEN) PostgreSQL Schema & Row-Level Security

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  role text not null default 'user' check (role in ('user', 'admin')),
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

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
  if lower(coalesce(new.email, '')) = 'herohawkgaming@gmail.com' then
    assigned_role := 'admin';
  else
    assigned_role := 'user';
  end if;

  user_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'member'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, role, verified, created_at)
  values (
    new.id,
    user_name,
    coalesce(new.email, ''),
    assigned_role,
    new.email_confirmed_at is not null,
    coalesce(new.created_at, now())
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when excluded.full_name <> '' then excluded.full_name
          else public.profiles.full_name
        end,
        verified = excluded.verified;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_self_name" on public.profiles;
create policy "profiles_update_self_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Catalog Products
create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  name text not null,
  category text not null check (category in ('apps', 'games', 'books', 'assets')),
  sub_category text not null,
  developer_or_author text not null,
  publisher_info text not null,
  short_description text not null,
  about text not null,
  whats_new text not null default '',
  features jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  permissions jsonb default '[]'::jsonb,
  privacy_policy_summary text,
  license_info text,
  polygon_count text,
  page_count integer,
  reading_preview jsonb default '[]'::jsonb,
  formats jsonb not null default '[]'::jsonb,
  platforms jsonb not null default '[]'::jsonb,
  version text not null,
  version_history jsonb not null default '[]'::jsonb,
  download_size text not null,
  file_name text not null,
  file_data_url text,
  price_cents integer not null default 0 check (price_cents >= 0),
  artwork_url text not null default '',
  artwork_variant text not null default 'image',
  screenshots jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  popular boolean not null default false,
  collection_ids jsonb not null default '[]'::jsonb,
  status text not null default 'published' check (status in ('draft', 'review', 'published', 'unpublished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "products_select_published_or_admin" on public.products;
create policy "products_select_published_or_admin"
  on public.products for select
  using (status = 'published' or public.is_admin());

drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
  on public.products for insert
  with check (public.is_admin());

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
  on public.products for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
  on public.products for delete
  using (public.is_admin());

-- Curated Collections
create table if not exists public.collections (
  id text primary key,
  title text not null,
  subtitle text not null,
  description text not null,
  category text default 'all',
  hero_image_url text not null default '',
  featured boolean not null default false
);

alter table public.collections enable row level security;

drop policy if exists "collections_public_select" on public.collections;
create policy "collections_public_select"
  on public.collections for select
  using (true);

drop policy if exists "collections_admin_write" on public.collections;
create policy "collections_admin_write"
  on public.collections for all
  using (public.is_admin())
  with check (public.is_admin());

-- Store Configuration (Category Filter Chips)
create table if not exists public.store_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.store_config enable row level security;

drop policy if exists "store_config_public_select" on public.store_config;
create policy "store_config_public_select"
  on public.store_config for select
  using (true);

drop policy if exists "store_config_admin_write" on public.store_config;
create policy "store_config_admin_write"
  on public.store_config for all
  using (public.is_admin())
  with check (public.is_admin());

-- User Downloads
create table if not exists public.downloads (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  product_name text not null,
  category text not null,
  version text not null,
  file_size text not null,
  file_name text not null,
  status text not null default 'ready' check (status in ('downloading', 'ready', 'failed')),
  downloaded_at timestamptz not null default now()
);

alter table public.downloads enable row level security;

drop policy if exists "downloads_select_owner_or_admin" on public.downloads;
create policy "downloads_select_owner_or_admin"
  on public.downloads for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "downloads_insert_owner" on public.downloads;
create policy "downloads_insert_owner"
  on public.downloads for insert
  with check (auth.uid() = user_id);

-- User Purchases
create table if not exists public.purchases (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  product_name text not null,
  category text not null,
  price_cents integer not null check (price_cents >= 0),
  receipt_code text not null,
  purchased_at timestamptz not null default now()
);

alter table public.purchases enable row level security;

drop policy if exists "purchases_select_owner_or_admin" on public.purchases;
create policy "purchases_select_owner_or_admin"
  on public.purchases for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "purchases_insert_owner" on public.purchases;
create policy "purchases_insert_owner"
  on public.purchases for insert
  with check (auth.uid() = user_id);

-- User Wishlists
create table if not exists public.wishlists (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.wishlists enable row level security;

drop policy if exists "wishlists_owner_all" on public.wishlists;
create policy "wishlists_owner_all"
  on public.wishlists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- User Settings & Search History
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'dark', 'light')),
  wifi_only_hint boolean not null default false,
  auto_check_updates boolean not null default true,
  recent_searches jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_owner_all" on public.user_settings;
create policy "user_settings_owner_all"
  on public.user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Admin Activity Logs
create table if not exists public.admin_logs (
  id text primary key,
  actor_email text not null,
  action text not null,
  target_name text not null,
  timestamp timestamptz not null default now()
);

alter table public.admin_logs enable row level security;

drop policy if exists "admin_logs_admin_all" on public.admin_logs;
create policy "admin_logs_admin_all"
  on public.admin_logs for all
  using (public.is_admin())
  with check (public.is_admin());

-- Explicit role privileges (enforced together with Row-Level Security)
grant usage on schema public to anon, authenticated;
grant select on public.products, public.collections, public.store_config to anon, authenticated;
grant insert, update, delete on public.products, public.collections, public.store_config to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.downloads, public.purchases to authenticated;
grant select, insert, delete on public.wishlists to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select, insert on public.admin_logs to authenticated;
