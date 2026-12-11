-- HEAVEN Cloud Store — Google Drive & Relational Catalog Backend Migration

-- 1. Product Types Registry
create table if not exists public.product_types (
  id text primary key check (id in ('apps', 'games', 'books', 'assets')),
  label text not null,
  drive_folder_name text not null unique,
  drive_folder_id text,
  allowed_formats jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.product_types enable row level security;

drop policy if exists "product_types_public_select" on public.product_types;
create policy "product_types_public_select"
  on public.product_types for select
  using (true);

drop policy if exists "product_types_admin_write" on public.product_types;
create policy "product_types_admin_write"
  on public.product_types for all
  using (public.is_admin())
  with check (public.is_admin());

insert into public.product_types (id, label, drive_folder_name, allowed_formats)
values
  ('apps', 'Apps', 'Apps', '["APK"]'::jsonb),
  ('games', 'Games', 'Games', '["ZIP", "APK", "DMG", "EXE", "APPIMAGE"]'::jsonb),
  ('books', 'Books', 'Books', '["PDF", "EPUB", "MOBI", "AZW3"]'::jsonb),
  ('assets', 'Digital Assets', 'Assets', '["PNG", "JPG", "JPEG", "SVG", "PSD", "AI", "TIFF", "WEBP", "OBJ", "FBX", "GLB", "GLTF", "BLEND", "STL", "USD", "USDZ", "DAE", "3DS", "ZIP", "JSON", "WAV", "FLAC", "MP3"]'::jsonb)
on conflict (id) do update
  set label = excluded.label,
      drive_folder_name = excluded.drive_folder_name,
      allowed_formats = excluded.allowed_formats,
      updated_at = now();

-- 2. Product Categories (linked to Product Types & Google Drive folders)
create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  product_type text not null references public.product_types(id) on delete cascade,
  name text not null,
  slug text not null,
  drive_folder_id text,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_type, slug)
);

alter table public.product_categories enable row level security;

drop policy if exists "product_categories_public_select" on public.product_categories;
create policy "product_categories_public_select"
  on public.product_categories for select
  using (true);

drop policy if exists "product_categories_admin_write" on public.product_categories;
create policy "product_categories_admin_write"
  on public.product_categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed default subcategories cleanly if not already present
insert into public.product_categories (product_type, name, slug, display_order)
values
  ('apps', 'Productivity', 'productivity', 1),
  ('apps', 'Tools', 'tools', 2),
  ('apps', 'Audio & Utilities', 'audio-utilities', 3),
  ('apps', 'Design Tools', 'design-tools', 4),
  ('apps', 'Education', 'education', 5),
  ('apps', 'Entertainment', 'entertainment', 6),
  ('apps', 'Finance', 'finance', 7),
  ('apps', 'Lifestyle', 'lifestyle', 8),
  ('apps', 'Communication', 'communication', 9),
  ('games', 'Action', 'action', 1),
  ('games', 'Adventure', 'adventure', 2),
  ('games', 'Arcade', 'arcade', 3),
  ('games', 'Casual', 'casual', 4),
  ('games', 'Puzzle', 'puzzle', 5),
  ('games', 'Racing', 'racing', 6),
  ('games', 'Simulation', 'simulation', 7),
  ('games', 'Strategy', 'strategy', 8),
  ('games', 'Sports', 'sports', 9),
  ('books', 'Technology', 'technology', 1),
  ('books', 'Programming', 'programming', 2),
  ('books', 'Business', 'business', 3),
  ('books', 'Education', 'education', 4),
  ('books', 'Fiction', 'fiction', 5),
  ('books', 'Non-fiction', 'non-fiction', 6),
  ('books', 'Guides', 'guides', 7),
  ('books', 'Self-Development', 'self-development', 8),
  ('assets', '3D Models', '3d-models', 1),
  ('assets', 'Textures', 'textures', 2),
  ('assets', 'Materials', 'materials', 3),
  ('assets', 'UI Kits', 'ui-kits', 4),
  ('assets', 'Icons', 'icons', 5),
  ('assets', 'Fonts', 'fonts', 6),
  ('assets', 'Audio', 'audio', 7),
  ('assets', 'Templates', 'templates', 8),
  ('assets', 'Developer Resources', 'developer-resources', 9)
on conflict (product_type, slug) do nothing;

-- 3. Extend public.products safely with relational Drive references, archive status, and upload state
alter table public.products
  drop constraint if exists products_status_check;

alter table public.products
  add constraint products_status_check
  check (status in ('draft', 'review', 'published', 'unpublished', 'archived'));

alter table public.products
  add column if not exists category_id uuid references public.product_categories(id) on delete set null,
  add column if not exists tags jsonb not null default '[]'::jsonb,
  add column if not exists languages jsonb not null default '["English"]'::jsonb,
  add column if not exists license_type text default 'HEAVEN Standard Digital License',
  add column if not exists drive_folder_id text,
  add column if not exists drive_versions_folder_id text,
  add column if not exists drive_public_folder_id text,
  add column if not exists drive_json_file_id text,
  add column if not exists download_available boolean not null default false,
  add column if not exists upload_status text not null default 'idle' check (upload_status in ('idle', 'uploading', 'ready', 'missing_binary', 'failed')),
  add column if not exists upload_error text,
  add column if not exists last_synced_at timestamptz;

-- Link existing products to product_categories where possible
update public.products p
set category_id = c.id
from public.product_categories c
where p.category_id is null
  and p.category = c.product_type
  and lower(p.sub_category) = lower(c.name);

-- 4. Product Versions (keeps private Drive binary file IDs protected; never directly readable by public anon/users)
create table if not exists public.product_versions (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  version text not null,
  release_date text not null,
  release_notes text not null default '',
  file_name text not null,
  file_format text not null,
  file_size_bytes bigint not null default 0,
  file_size_label text not null,
  mime_type text not null default 'application/octet-stream',
  sha256_checksum text,
  md5_checksum text,
  drive_folder_id text,
  drive_file_id text,
  upload_status text not null default 'pending' check (upload_status in ('pending', 'uploading', 'ready', 'missing_binary', 'failed')),
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, version)
);

alter table public.product_versions enable row level security;

drop policy if exists "product_versions_admin_all" on public.product_versions;
create policy "product_versions_admin_all"
  on public.product_versions for all
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Product Media (Public artwork strictly under Product-ID/Public/* or Collection hero artwork)
create table if not exists public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id text references public.products(id) on delete cascade,
  collection_id text references public.collections(id) on delete cascade,
  media_type text not null check (media_type in ('icon', 'screenshot', 'preview', 'promotional', 'collection_hero')),
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null default 0,
  drive_folder_id text,
  drive_file_id text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (product_id is not null or collection_id is not null)
);

alter table public.product_media enable row level security;

drop policy if exists "product_media_public_select" on public.product_media;
create policy "product_media_public_select"
  on public.product_media for select
  using (
    public.is_admin()
    or collection_id is not null
    or exists (
      select 1 from public.products p
      where p.id = product_media.product_id
        and p.status = 'published'
    )
  );

drop policy if exists "product_media_admin_write" on public.product_media;
create policy "product_media_admin_write"
  on public.product_media for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Server-only Resumable Upload Sessions (never exposed to clients)
create table if not exists public.drive_upload_sessions (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  version text not null,
  file_name text not null,
  file_format text not null,
  mime_type text not null,
  total_bytes bigint not null check (total_bytes > 0),
  uploaded_bytes bigint not null default 0 check (uploaded_bytes >= 0),
  sha256_checksum text,
  drive_folder_id text not null,
  drive_session_uri text not null,
  status text not null default 'active' check (status in ('active', 'completed', 'failed', 'expired')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.drive_upload_sessions enable row level security;
revoke all on public.drive_upload_sessions from anon, authenticated;

-- 7. Drive Reconciliation Audits (Admin-only)
create table if not exists public.drive_sync_audits (
  id uuid primary key default gen_random_uuid(),
  checked_by uuid references auth.users(id) on delete set null,
  status text not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.drive_sync_audits enable row level security;

drop policy if exists "drive_sync_audits_admin_all" on public.drive_sync_audits;
create policy "drive_sync_audits_admin_all"
  on public.drive_sync_audits for all
  using (public.is_admin())
  with check (public.is_admin());

-- 8. Discovery, Filtering, and Relational Indexes
create index if not exists idx_products_status_category_updated
  on public.products (status, category, updated_at desc);

create index if not exists idx_products_sub_category
  on public.products (sub_category);

create index if not exists idx_products_category_id
  on public.products (category_id);

create index if not exists idx_product_versions_product_current
  on public.product_versions (product_id, is_current, created_at desc);

create index if not exists idx_product_media_product_type_sort
  on public.product_media (product_id, media_type, sort_order);

create index if not exists idx_product_categories_type_order
  on public.product_categories (product_type, display_order);

-- 9. Role Grants (explicit + full service_role access)
grant select on public.product_types, public.product_categories, public.product_media to anon, authenticated;
grant insert, update, delete on public.product_types, public.product_categories, public.product_media to authenticated;
grant select, insert, update, delete on public.product_versions, public.drive_sync_audits to authenticated;

grant all privileges on public.product_types,
  public.product_categories,
  public.product_versions,
  public.product_media,
  public.drive_upload_sessions,
  public.drive_sync_audits
  to service_role;
