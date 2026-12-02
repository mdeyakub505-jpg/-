-- =====================================================
-- Supabase SQL Editor-এ এই পুরো ফাইলটি পেস্ট করে RUN দিন
-- =====================================================

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name_bn text not null,
  name_en text,
  desc_bn text,
  desc_en text,
  category text default 'General',
  price numeric not null check (price >= 0),
  sale_price numeric check (sale_price >= 0),
  stock int not null default 0 check (stock >= 0),
  sizes text[] default '{}',
  colors text[] default '{}',
  images text[] default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity,
  customer_name text not null,
  phone text not null,
  email text,
  address text not null,
  zone text not null default 'dhaka',
  note text,
  items jsonb not null,
  subtotal numeric not null,
  shipping numeric not null,
  total numeric not null,
  payment_method text not null default 'COD',
  status text not null default 'pending'
    check (status in ('pending','confirmed','shipped','delivered','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- অ্যাডমিন চেক ফাংশন
create or replace function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

alter table products enable row level security;
alter table orders   enable row level security;
alter table admins   enable row level security;

-- PRODUCTS: সবাই active প্রোডাক্ট দেখবে, শুধু অ্যাডমিন বদলাতে পারবে
drop policy if exists "products read" on products;
drop policy if exists "products admin insert" on products;
drop policy if exists "products admin update" on products;
drop policy if exists "products admin delete" on products;
create policy "products read" on products for select using (active or is_admin());
create policy "products admin insert" on products for insert with check (is_admin());
create policy "products admin update" on products for update using (is_admin()) with check (is_admin());
create policy "products admin delete" on products for delete using (is_admin());

-- ORDERS: সরাসরি কেউ লিখতে পারবে না; শুধু অ্যাডমিন দেখতে/বদলাতে পারবে
drop policy if exists "orders admin all" on orders;
create policy "orders admin all" on orders for all using (is_admin()) with check (is_admin());

-- ADMINS: নিজের রো শুধু নিজে দেখতে পারবে
drop policy if exists "admins self read" on admins;
create policy "admins self read" on admins for select using (user_id = auth.uid());

-- অর্ডার দেওয়ার ফাংশন: দাম ও স্টক সার্ভারেই হিসাব হয়, ক্লায়েন্ট দাম বদলাতে পারবে না
create or replace function place_order(
  p_name text, p_phone text, p_email text, p_address text,
  p_zone text, p_note text, p_items jsonb
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; prod products; q int;
  sub numeric := 0; ship numeric; lines jsonb := '[]'::jsonb; ono bigint;
begin
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(coalesce(p_phone,''))) < 6
     or length(trim(coalesce(p_address,''))) < 5 then
    raise exception 'invalid customer info';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'invalid cart';
  end if;

  for it in select value from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    if q < 1 or q > 20 then raise exception 'invalid quantity'; end if;
    select * into prod from products where id = (it->>'id')::uuid and active for update;
    if not found then raise exception 'product unavailable'; end if;
    if prod.stock < q then raise exception 'out of stock: %', coalesce(prod.name_en, prod.name_bn); end if;
    update products set stock = stock - q where id = prod.id;
    sub := sub + coalesce(prod.sale_price, prod.price) * q;
    lines := lines || jsonb_build_object(
      'id', prod.id,
      'name', coalesce(prod.name_en, prod.name_bn),
      'name_bn', prod.name_bn,
      'price', coalesce(prod.sale_price, prod.price),
      'qty', q,
      'size', it->>'size',
      'color', it->>'color'
    );
  end loop;

  -- ডেলিভারি চার্জ: ঢাকার ভিতরে 70, বাইরে 120 (এখানে বদলাতে পারেন)
  ship := case when p_zone = 'dhaka' then 70 else 120 end;

  insert into orders(customer_name, phone, email, address, zone, note, items, subtotal, shipping, total)
  values (trim(p_name), trim(p_phone), nullif(trim(coalesce(p_email,'')),''), trim(p_address),
          case when p_zone = 'dhaka' then 'dhaka' else 'outside' end,
          nullif(trim(coalesce(p_note,'')),''), lines, sub, ship, sub + ship)
  returning order_no into ono;
  return ono;
end $$;

revoke all on function place_order(text,text,text,text,text,text,jsonb) from public;
grant execute on function place_order(text,text,text,text,text,text,jsonb) to anon, authenticated;

-- ছবির বাকেট
insert into storage.buckets (id, name, public) values ('product-images','product-images', true)
on conflict (id) do nothing;

drop policy if exists "img public read" on storage.objects;
drop policy if exists "img admin insert" on storage.objects;
drop policy if exists "img admin update" on storage.objects;
drop policy if exists "img admin delete" on storage.objects;
create policy "img public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "img admin insert" on storage.objects for insert with check (bucket_id = 'product-images' and is_admin());
create policy "img admin update" on storage.objects for update using (bucket_id = 'product-images' and is_admin());
create policy "img admin delete" on storage.objects for delete using (bucket_id = 'product-images' and is_admin());

-- =====================================================
-- ধাপ ২ (আলাদা করে চালাবেন): নিজেকে অ্যাডমিন বানান
-- আগে Authentication > Users এ নিজের ইমেইল-পাসওয়ার্ড দিয়ে ইউজার বানান, তারপর:
--
-- insert into admins (user_id)
-- select id from auth.users where email = 'আপনার@ইমেইল.com';
-- =====================================================
