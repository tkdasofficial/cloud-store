-- Add unique 12-character uppercase alphanumeric Product Identity Code (PID) to products.
-- Used for canonical category product URLs:
--   /apps/id=[PID]
--   /games/id=[PID]
--   /books/id=[PID]
--   /assets/id=[PID]

create or replace function public.generate_product_pid()
returns text
language plpgsql
volatile
as $$
declare
  chars constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  letters constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  digits constant text := '0123456789';
  candidate text;
  i integer;
  byte_val integer;
  raw_bytes bytea;
begin
  loop
    raw_bytes := extensions.gen_random_bytes(12);
    candidate := '';
    for i in 0..11 loop
      byte_val := get_byte(raw_bytes, i);
      candidate := candidate || substr(chars, (byte_val % length(chars)) + 1, 1);
    end loop;

    -- Guarantee a mix of uppercase letters and digits
    if candidate !~ '[A-Z]' then
      raw_bytes := extensions.gen_random_bytes(2);
      candidate := overlay(
        candidate
        placing substr(letters, (get_byte(raw_bytes, 0) % length(letters)) + 1, 1)
        from (get_byte(raw_bytes, 1) % 12) + 1
        for 1
      );
    end if;

    if candidate !~ '[0-9]' then
      raw_bytes := extensions.gen_random_bytes(2);
      candidate := overlay(
        candidate
        placing substr(digits, (get_byte(raw_bytes, 0) % length(digits)) + 1, 1)
        from (get_byte(raw_bytes, 1) % 12) + 1
        for 1
      );
    end if;

    if candidate ~ '^[A-Z0-9]{12}$'
       and candidate ~ '[A-Z]'
       and candidate ~ '[0-9]'
       and not exists (select 1 from public.products where product_code = candidate)
    then
      return candidate;
    end if;
  end loop;
end;
$$;

alter table public.products
  add column if not exists product_code text;

-- Backfill any existing products without a valid unique 12-char PID
do $$
declare
  rec record;
begin
  for rec in
    select id
    from public.products
    where product_code is null
       or product_code !~ '^[A-Z0-9]{12}$'
       or product_code !~ '[A-Z]'
       or product_code !~ '[0-9]'
  loop
    update public.products
    set product_code = public.generate_product_pid()
    where id = rec.id;
  end loop;
end;
$$;

alter table public.products
  alter column product_code set default public.generate_product_pid(),
  alter column product_code set not null;

create unique index if not exists products_product_code_key
  on public.products (product_code);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'products_product_code_format_chk'
  ) then
    alter table public.products
      add constraint products_product_code_format_chk
      check (
        product_code ~ '^[A-Z0-9]{12}$'
        and product_code ~ '[A-Z]'
        and product_code ~ '[0-9]'
      );
  end if;
end;
$$;
