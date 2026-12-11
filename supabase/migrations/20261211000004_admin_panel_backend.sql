-- HEAVEN Cloud Store — Complete 12-Page Admin Panel Backend Schema & RLS

-- 1. Extend product_categories with visibility, status, and description
alter table public.product_categories
  add column if not exists is_visible boolean not null default true,
  add column if not exists status text not null default 'active' check (status in ('active', 'hidden')),
  add column if not exists description text not null default '';

drop policy if exists "product_categories_public_select" on public.product_categories;
create policy "product_categories_public_select"
  on public.product_categories for select
  using (is_visible = true or public.is_admin());

-- 2. Extend collections with visibility and display ordering
alter table public.collections
  add column if not exists is_visible boolean not null default true,
  add column if not exists display_order integer not null default 0;

drop policy if exists "collections_public_select" on public.collections;
create policy "collections_public_select"
  on public.collections for select
  using (is_visible = true or public.is_admin());

-- 3. Extend product_versions with release publishing controls
alter table public.product_versions
  add column if not exists is_published boolean not null default true,
  add column if not exists status text not null default 'published' check (status in ('published', 'unpublished', 'archived'));

-- 4. Extend profiles with account moderation status & protect against client mutation
alter table public.profiles
  add column if not exists status text not null default 'active' check (status in ('active', 'restricted', 'suspended')),
  add column if not exists status_reason text,
  add column if not exists status_updated_at timestamptz;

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
       or new.admin_2fa_required is distinct from old.admin_2fa_required
       or new.status is distinct from old.status
       or new.status_reason is distinct from old.status_reason
       or new.status_updated_at is distinct from old.status_updated_at then
      raise exception 'Unauthorized modification of protected account attributes';
    end if;
  end if;
  return new;
end;
$$;

-- 5. Extend purchases with real payment & refund tracking
alter table public.purchases
  add column if not exists payment_status text not null default 'paid' check (payment_status in ('pending', 'paid', 'refunded', 'failed')),
  add column if not exists payment_provider text not null default 'HEAVEN Checkout',
  add column if not exists transaction_ref text,
  add column if not exists refunded_at timestamptz,
  add column if not exists refund_reason text;

update public.purchases
set transaction_ref = coalesce(transaction_ref, receipt_code)
where transaction_ref is null;

drop policy if exists "purchases_admin_update" on public.purchases;
create policy "purchases_admin_update"
  on public.purchases for update
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Product Reviews (Real backend moderation)
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null default 'Member',
  user_email text not null default '',
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  body text not null,
  status text not null default 'published' check (status in ('published', 'hidden', 'flagged')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.product_reviews enable row level security;

drop policy if exists "product_reviews_select" on public.product_reviews;
create policy "product_reviews_select"
  on public.product_reviews for select
  using (status = 'published' or auth.uid() = user_id or public.is_admin());

drop policy if exists "product_reviews_insert_owner" on public.product_reviews;
create policy "product_reviews_insert_owner"
  on public.product_reviews for insert
  with check (auth.uid() = user_id);

drop policy if exists "product_reviews_admin_manage" on public.product_reviews;
create policy "product_reviews_admin_manage"
  on public.product_reviews for all
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Product Reports & User Feedback Moderation
create table if not exists public.product_reports (
  id uuid primary key default gen_random_uuid(),
  product_id text references public.products(id) on delete set null,
  product_name text not null default '',
  reporter_id uuid references auth.users(id) on delete set null,
  reporter_email text not null default 'guest',
  reason text not null default 'Listing issue',
  details text not null,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.product_reports enable row level security;

drop policy if exists "product_reports_select" on public.product_reports;
create policy "product_reports_select"
  on public.product_reports for select
  using (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "product_reports_insert" on public.product_reports;
create policy "product_reports_insert"
  on public.product_reports for insert
  with check (reporter_id is null or auth.uid() = reporter_id);

drop policy if exists "product_reports_admin_manage" on public.product_reports;
create policy "product_reports_admin_manage"
  on public.product_reports for all
  using (public.is_admin())
  with check (public.is_admin());

-- 8. Default Store-Wide Configuration in store_config
insert into public.store_config (key, value)
values (
  'store_settings',
  '{
    "storeName": "HEAVEN Cloud Store",
    "storeTagline": "Independent monochrome marketplace for Apps, Games, Books, and Digital Assets.",
    "supportEmail": "support@heaven.cloud",
    "allowGuestDownloads": true,
    "maintenanceMode": false,
    "defaultLicenseType": "HEAVEN Standard Digital License",
    "featuredLimit": 8,
    "showFeaturedCollections": true,
    "requireSignedInPaidDownloads": true
  }'::jsonb
)
on conflict (key) do nothing;

-- 9. Indexes & Grants
create index if not exists idx_product_reviews_product_status
  on public.product_reviews (product_id, status, created_at desc);

create index if not exists idx_product_reports_status_created
  on public.product_reports (status, created_at desc);

create index if not exists idx_purchases_payment_status_created
  on public.purchases (payment_status, purchased_at desc);

grant select on public.product_reviews to anon, authenticated;
grant insert on public.product_reviews to authenticated;
grant update, delete on public.product_reviews to authenticated;

grant insert on public.product_reports to anon, authenticated;
grant select, update, delete on public.product_reports to authenticated;

grant update on public.purchases to authenticated;

grant all privileges on public.product_reviews,
  public.product_reports
  to service_role;
