-- Obsah, který správce upravuje v administraci: údaje fondu, úspěchy a fotky u novinek.

-- ---------------------------------------------------------------- údaje fondu

-- Jediný řádek. Všechno v něm je veřejné, ukazuje se v patičce a u platby převodem.
create table settings (
  id boolean primary key default true check (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Výchozí hodnoty převzaté ze starého webu (prosinec 2026). Fond je potvrdí nebo opraví v administraci.
-- Číslo účtu tu záměrně není: dokud ho správce nevyplní, platí BANK_IBAN z nastavení serveru.
insert into settings (data) values ('{
  "name": "Nadační fond Future for Ukraine",
  "companyId": "17764343",
  "address": "Pernerova 293/11, Karlín\n186 00 Praha",
  "email": "info@futureforukraine.eu",
  "phone": "",
  "statute": "https://futureforukraine.eu/statut-nadacniho-fondu/",
  "reports": "",
  "iban": "",
  "accountLabel": "",
  "facebook": "",
  "instagram": "",
  "about": {}
}');

create function public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select data from settings
$$;

create function admin_save_settings(p jsonb) returns jsonb
language sql set search_path = public as $$
  update settings set data = p, updated_at = now() returning data
$$;

-- ---------------------------------------------------------------- novinky ke sbírkám

alter table project_updates add column image text;
alter table project_updates add column created_at timestamptz not null default now();

create function update_json(u project_updates) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', u.id, 'date', u.published_on, 'title', u.title, 'body', u.body, 'image', u.image)
$$;

-- Novou novinku založí, existující přepíše.
create function admin_save_update(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare uid uuid := nullif(p ->> 'id', '')::uuid;
begin
  if uid is null then
    insert into project_updates (project_id, published_on, title, body, image)
    values ((p ->> 'projectId')::uuid, (p ->> 'date')::date, p -> 'title', p -> 'body', nullif(p ->> 'image', ''))
    returning id into uid;
  else
    update project_updates set published_on = (p ->> 'date')::date, title = p -> 'title', body = p -> 'body',
      image = nullif(p ->> 'image', '')
    where id = uid and project_id = (p ->> 'projectId')::uuid;
    if not found then raise exception 'update_not_found'; end if;
  end if;
  return jsonb_build_object('id', uid);
end $$;

drop function admin_add_update(jsonb);

create or replace function public_project(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select project_card(p) || jsonb_build_object(
    'description', p.description,
    'budget', p.budget,
    'updates', (select coalesce(jsonb_agg(update_json(u) order by u.published_on desc, u.created_at desc), '[]')
        from project_updates u where u.project_id = p.id),
    'recent', (select coalesce(jsonb_agg(r.x), '[]') from (
        select jsonb_build_object(
          'name', case when d.is_anonymous then null else nullif(trim(d.name), '') end,
          'amount', d.amount, 'currency', d.currency) as x
        from donations d where d.project_id = p.id and d.status = 'paid'
        order by d.paid_at desc limit 5) r))
  from projects p where p.slug = p_slug and p.status in ('active', 'completed')
$$;

create or replace function admin_project(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select project_card(p) || jsonb_build_object('description', p.description, 'budget', p.budget,
    'openingCzk', p.opening_czk, 'openingDonors', p.opening_donors, 'sort', p.sort,
    'hasDonations', exists (select 1 from donations d where d.project_id = p.id),
    'updates', (select coalesce(jsonb_agg(update_json(u) order by u.published_on desc, u.created_at desc), '[]')
      from project_updates u where u.project_id = p.id))
  from projects p where p.id = p_id
$$;

-- Smazat jde jen sbírka bez jediného daru, i nezaplaceného. Jinak ji stačí přepnout do konceptu.
create function admin_delete_project(p_id uuid) returns jsonb
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from donations where project_id = p_id) then raise exception 'project_has_donations'; end if;
  delete from projects where id = p_id;
  return to_jsonb(found);
end $$;

-- ---------------------------------------------------------------- úspěchy

-- Co se podařilo, i mimo konkrétní sbírku. Může odkazovat na sbírku, ze které se platilo.
create table achievements (
  id uuid primary key default gen_random_uuid(),
  published_on date not null default current_date,
  title jsonb not null,
  body jsonb not null default '{}',
  image text,
  project_id uuid references projects (id) on delete set null,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  check (coalesce(title ->> 'cs', '') <> '')
);
create index on achievements (published_on desc);
alter table achievements enable row level security;

create function achievement_json(a achievements, admin boolean) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('id', a.id, 'date', a.published_on, 'title', a.title, 'body', a.body,
    'image', a.image, 'published', a.is_published, 'projectId', a.project_id,
    'project', (select jsonb_build_object('slug', p.slug, 'title', p.title) from projects p
                where p.id = a.project_id and (admin or p.status in ('active', 'completed'))))
$$;

-- Bez limitu vrátí všechny zveřejněné.
create function public_achievements(p_limit integer default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select achievement_json(a, false) as j from achievements a where a.is_published
    order by a.published_on desc, a.created_at desc limit p_limit) x
$$;

create function admin_achievements() returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(achievement_json(a, true) order by a.published_on desc, a.created_at desc), '[]')
  from achievements a
$$;

create function admin_achievement(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select achievement_json(a, true) from achievements a where a.id = p_id
$$;

create function admin_save_achievement(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare aid uuid := nullif(p ->> 'id', '')::uuid;
begin
  if aid is null then
    insert into achievements (title) values (p -> 'title') returning id into aid;
  end if;
  update achievements set published_on = (p ->> 'date')::date, title = p -> 'title', body = p -> 'body',
    image = nullif(p ->> 'image', ''), project_id = nullif(p ->> 'projectId', '')::uuid,
    is_published = (p ->> 'published')::boolean
  where id = aid;
  if not found then raise exception 'achievement_not_found'; end if;
  return jsonb_build_object('id', aid);
end $$;

create function admin_delete_achievement(p_id uuid) returns jsonb
language sql set search_path = public as $$
  delete from achievements where id = p_id returning jsonb_build_object('id', id)
$$;

-- ---------------------------------------------------------------- oprávnění

alter table settings enable row level security;
revoke all on settings, achievements from anon, authenticated;
grant select, insert, update, delete on settings, achievements to service_role;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public_projects(), public_project(text), public_stats(), current_rate(),
  public_settings(), public_achievements(integer) to anon, authenticated;
grant execute on all functions in schema public to service_role;
