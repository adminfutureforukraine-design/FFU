-- E-shop: produkty a objednávky. Ceny v haléřích, jen v Kč (doprava jen po Česku).
-- Cenu objednávky vždy počítá databáze z vlastních produktů, nikdy nevěří částce z prohlížeče.

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title jsonb not null,
  summary jsonb not null default '{}',
  description jsonb not null default '{}',    -- očištěné HTML z editoru
  category jsonb not null default '{}',
  price_czk bigint not null check (price_czk > 0),
  images jsonb not null default '[]' check (jsonb_typeof(images) = 'array'),
  -- Velikosti, např. [{"size": "M", "inStock": true}]. Prázdné pole = produkt bez velikostí.
  sizes jsonb not null default '[]' check (jsonb_typeof(sizes) = 'array'),
  in_stock boolean not null default true,
  status text not null default 'draft' check (status in ('draft', 'active')),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(title ->> 'cs', '') <> '')
);

create sequence order_number start 1001;

create table orders (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('order_number'),
  email text not null,
  name text not null,
  phone text not null,
  locale text not null check (locale in ('cs', 'en', 'uk')),
  shipping text not null check (shipping in ('point', 'home')),
  shipping_czk bigint not null check (shipping_czk >= 0),
  point jsonb,                                 -- výdejní místo Zásilkovny {id, name, address}
  address jsonb,                               -- {street, city, zip}
  items jsonb not null,                        -- kopie položek v době objednávky
  items_czk bigint not null check (items_czk > 0),
  total_czk bigint not null check (total_czk > 0),
  note text,
  consent boolean not null default false,
  provider text not null check (provider in ('demo', 'stripe')),
  payment_ref text unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'shipped', 'cancelled', 'refunded')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  shipped_at timestamptz,
  check ((shipping = 'point' and point is not null) or (shipping = 'home' and address is not null))
);
create index on orders (created_at desc);

-- ---------------------------------------------------------------- veřejné čtení

create function product_card(p products) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', p.id, 'slug', p.slug, 'title', p.title, 'summary', p.summary, 'category', p.category,
    'price', p.price_czk, 'image', p.images ->> 0, 'inStock', p.in_stock, 'status', p.status)
$$;

create function public_products() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(product_card(p) order by p.sort, p.created_at desc), '[]')
  from products p where p.status = 'active'
$$;

create function public_product(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select product_card(p) || jsonb_build_object('description', p.description, 'images', p.images, 'sizes', p.sizes)
  from products p where p.slug = p_slug and p.status = 'active'
$$;

-- ---------------------------------------------------------------- jen server (service_role)

-- Položky: [{"slug", "size", "qty"}]. Doprava: cena z údajů fondu (settings.data.shippingPoint / shippingHome, v Kč).
create function create_order(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare
  item jsonb; pr products; qty integer; size text; lines jsonb := '[]'; subtotal bigint := 0;
  ship text := p ->> 'shipping'; ship_czk bigint; new_order orders;
begin
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') not between 1 and 30 then
    raise exception 'order_empty';
  end if;
  for item in select * from jsonb_array_elements(p -> 'items') loop
    select * into pr from products where slug = item ->> 'slug' and status = 'active';
    if pr.id is null or not pr.in_stock then raise exception 'product_unavailable'; end if;
    qty := (item ->> 'qty')::integer;
    if qty is null or qty not between 1 and 20 then raise exception 'bad_quantity'; end if;
    size := nullif(item ->> 'size', '');
    if jsonb_array_length(pr.sizes) > 0 then
      if size is null or not exists (select 1 from jsonb_array_elements(pr.sizes) s
          where s ->> 'size' = size and coalesce((s ->> 'inStock')::boolean, true)) then
        raise exception 'size_unavailable';
      end if;
    else
      size := null;
    end if;
    subtotal := subtotal + pr.price_czk * qty;
    lines := lines || jsonb_build_object('productId', pr.id, 'slug', pr.slug, 'title', pr.title, 'size', size,
      'qty', qty, 'price', pr.price_czk, 'image', pr.images ->> 0);
  end loop;

  select coalesce((data ->> case ship when 'point' then 'shippingPoint' when 'home' then 'shippingHome' end)::bigint, 149) * 100
    into ship_czk from settings;
  if ship not in ('point', 'home') or ship_czk is null then raise exception 'bad_shipping'; end if;

  insert into orders (email, name, phone, locale, shipping, shipping_czk, point, address, items, items_czk, total_czk, note, consent, provider)
  values (lower(trim(p ->> 'email')), trim(p ->> 'name'), trim(p ->> 'phone'), p ->> 'locale', ship, ship_czk,
    case when ship = 'point' then p -> 'point' end, case when ship = 'home' then p -> 'address' end,
    lines, subtotal, subtotal + ship_czk, nullif(trim(p ->> 'note'), ''), coalesce((p ->> 'consent')::boolean, false), p ->> 'provider')
  returning * into new_order;
  return order_json(new_order);
end $$;

create function order_json(o orders) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', o.id, 'number', o.number, 'email', o.email, 'name', o.name, 'phone', o.phone,
    'locale', o.locale, 'shipping', o.shipping, 'shippingCzk', o.shipping_czk, 'point', o.point, 'address', o.address,
    'items', o.items, 'itemsCzk', o.items_czk, 'total', o.total_czk, 'note', o.note, 'status', o.status,
    'provider', o.provider, 'adminNote', o.admin_note, 'createdAt', o.created_at, 'paidAt', o.paid_at, 'shippedAt', o.shipped_at)
$$;

-- Jako u darů: opakované volání nic nezmění a objednávku vrátí jen poprvé (e-mail se pošle jednou).
create function mark_order_paid(p_id uuid, p_ref text, p_amount_czk bigint) returns jsonb
language plpgsql set search_path = public as $$
declare o orders;
begin
  update orders set status = 'paid', payment_ref = p_ref, paid_at = now()
    where id = p_id and status = 'pending' and total_czk = p_amount_czk returning * into o;
  if o.id is null then return null; end if;
  return order_json(o);
end $$;

create function mark_order_refunded(p_ref text) returns jsonb
language sql set search_path = public as $$
  update orders set status = 'refunded' where payment_ref = p_ref and status in ('paid', 'shipped') returning to_jsonb(true)
$$;

create function order_result(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select order_json(o) from orders o where o.id = p_id
$$;

create function admin_products() returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(product_card(p) order by p.sort, p.created_at desc), '[]') from products p
$$;

create function admin_product(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select product_card(p) || jsonb_build_object('description', p.description, 'images', p.images, 'sizes', p.sizes, 'sort', p.sort)
  from products p where p.id = p_id
$$;

create function admin_save_product(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare pid uuid := nullif(p ->> 'id', '')::uuid;
begin
  if pid is null then
    insert into products (slug, title, price_czk) values (p ->> 'slug', p -> 'title', (p ->> 'price')::bigint) returning id into pid;
  end if;
  update products set slug = p ->> 'slug', title = p -> 'title', summary = p -> 'summary', description = p -> 'description',
    category = p -> 'category', price_czk = (p ->> 'price')::bigint, images = p -> 'images', sizes = p -> 'sizes',
    in_stock = (p ->> 'inStock')::boolean, status = p ->> 'status', sort = coalesce((p ->> 'sort')::integer, 0), updated_at = now()
  where id = pid;
  if not found then raise exception 'product_not_found'; end if;
  return jsonb_build_object('id', pid);
end $$;

-- Objednávky mají vlastní kopii položek, takže smazání produktu je nerozbije.
create function admin_delete_product(p_id uuid) returns jsonb
language sql set search_path = public as $$
  delete from products where id = p_id returning jsonb_build_object('id', id)
$$;

create function admin_orders(p_limit integer default 300) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(x.j), '[]') from (select order_json(o) as j from orders o order by o.created_at desc limit p_limit) x
$$;

create function admin_order(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select order_json(o) from orders o where o.id = p_id
$$;

create function admin_set_order(p_id uuid, p_status text, p_note text) returns jsonb
language plpgsql set search_path = public as $$
declare o orders;
begin
  if p_status not in ('pending', 'paid', 'shipped', 'cancelled', 'refunded') then raise exception 'bad_status'; end if;
  update orders set status = p_status, admin_note = coalesce(p_note, ''),
    shipped_at = case when p_status = 'shipped' then coalesce(shipped_at, now()) else shipped_at end
  where id = p_id returning * into o;
  if o.id is null then raise exception 'order_not_found'; end if;
  return order_json(o);
end $$;

-- ---------------------------------------------------------------- oprávnění

alter table products enable row level security;
alter table orders enable row level security;
revoke all on products, orders from anon, authenticated;
revoke all on sequence order_number from anon, authenticated;
grant select, insert, update, delete on products, orders to service_role;
grant usage on sequence order_number to service_role;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public_projects(), public_project(text), public_stats(), current_rate(),
  public_settings(), public_achievements(integer), public_products(), public_product(text) to anon, authenticated;
grant execute on all functions in schema public to service_role;
