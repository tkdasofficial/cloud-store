-- Enhance public.product_reviews for storefront review submission, owner edit/delete,
-- duplicate prevention, field length constraints, and anti-tampering protection.

-- 1. Enforce one review per signed-in user per product
create unique index if not exists idx_product_reviews_unique_user_product
  on public.product_reviews (product_id, user_id)
  where user_id is not null;

-- 2. Add safe length constraints for user-supplied fields
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'product_reviews_body_len_chk'
      and conrelid = 'public.product_reviews'::regclass
  ) then
    alter table public.product_reviews
      add constraint product_reviews_body_len_chk
      check (char_length(trim(body)) between 1 and 2000);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'product_reviews_title_len_chk'
      and conrelid = 'public.product_reviews'::regclass
  ) then
    alter table public.product_reviews
      add constraint product_reviews_title_len_chk
      check (char_length(title) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'product_reviews_user_name_len_chk'
      and conrelid = 'public.product_reviews'::regclass
  ) then
    alter table public.product_reviews
      add constraint product_reviews_user_name_len_chk
      check (char_length(user_name) <= 80);
  end if;
end $$;

-- 3. Prevent non-admin users from altering moderation fields or moving a review
create or replace function public.guard_product_review_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;

  new.product_id := old.product_id;
  new.user_id := old.user_id;
  new.user_email := old.user_email;
  new.status := old.status;
  new.admin_note := old.admin_note;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_product_review_update on public.product_reviews;
create trigger trg_guard_product_review_update
  before update on public.product_reviews
  for each row
  execute function public.guard_product_review_update();

-- 4. Owner insert/update/delete policies (inserts always start as published)
drop policy if exists "product_reviews_insert_owner" on public.product_reviews;
create policy "product_reviews_insert_owner"
  on public.product_reviews for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'published'
    and admin_note is null
  );

drop policy if exists "product_reviews_update_owner" on public.product_reviews;
create policy "product_reviews_update_owner"
  on public.product_reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "product_reviews_delete_owner" on public.product_reviews;
create policy "product_reviews_delete_owner"
  on public.product_reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Safe public summary RPC (avoids exposing user_email to anonymous clients)
create or replace function public.get_product_public_reviews(
  p_product_id text,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  product_id text,
  user_id uuid,
  user_name text,
  rating integer,
  title text,
  body text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.product_id,
    r.user_id,
    r.user_name,
    r.rating,
    r.title,
    r.body,
    r.status,
    r.created_at,
    r.updated_at
  from public.product_reviews r
  where r.product_id = p_product_id
    and (r.status = 'published' or r.user_id = (select auth.uid()))
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.get_product_public_reviews(text, integer, integer) from public;
grant execute on function public.get_product_public_reviews(text, integer, integer) to anon, authenticated;

-- 6. Safe public rating breakdown RPC for accurate average & histogram counts
create or replace function public.get_product_review_summary(p_product_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'average', coalesce(round(avg(rating)::numeric, 2), 0),
    'count', count(*)::integer,
    'counts', jsonb_build_object(
      '5', count(*) filter (where rating = 5)::integer,
      '4', count(*) filter (where rating = 4)::integer,
      '3', count(*) filter (where rating = 3)::integer,
      '2', count(*) filter (where rating = 2)::integer,
      '1', count(*) filter (where rating = 1)::integer
    )
  )
  from public.product_reviews
  where product_id = p_product_id
    and status = 'published';
$$;

revoke all on function public.get_product_review_summary(text) from public;
grant execute on function public.get_product_review_summary(text) to anon, authenticated;

-- 7. Ensure anonymous REST queries cannot expose reviewer email addresses
revoke select on public.product_reviews from anon;
grant select (id, product_id, user_id, user_name, rating, title, body, status, created_at, updated_at)
  on public.product_reviews to anon;
