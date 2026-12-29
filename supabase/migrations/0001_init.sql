-- Future for Ukraine: základní schéma
-- Všechny částky jsou celá čísla v nejmenší jednotce měny (haléře, centy).
-- Web volá jen funkce níže, takže testovací i ostrá verze používají stejnou logiku.

create table projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title jsonb not null,                       -- {"cs": "...", "en": "...", "uk": "..."}
  summary jsonb not null default '{}',
  description jsonb not null default '{}',    -- očištěné HTML z editoru
  budget jsonb not null default '[]',         -- [{"label": {"cs": "..."}, "amount": 100000}]
  goal_czk bigint not null check (goal_czk > 0),
  opening_czk bigint not null default 0 check (opening_czk >= 0),   -- vybráno mimo web (Donio, převody)
  opening_donors integer not null default 0 check (opening_donors >= 0),
  web_czk bigint not null default 0,          -- jen přes trigger
  web_donations integer not null default 0,   -- jen přes trigger
  status text not null default 'draft' check (status in ('draft', 'active', 'completed')),
  cover_image text,
  variable_symbol text unique check (variable_symbol ~ '^[0-9]{1,10}$'),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(title ->> 'cs', '') <> '')
);

create table project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  published_on date not null default current_date,
  title jsonb not null,
  body jsonb not null default '{}'
);
create index on project_updates (project_id, published_on desc);

create table donors (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text,
  locale text not null default 'cs' check (locale in ('cs', 'en', 'uk')),
  email_consent boolean not null default false,
  email_consent_at timestamptz,
  total_donated_czk bigint not null default 0,
  donation_count integer not null default 0,
  first_donation_at timestamptz,
  last_donation_at timestamptz
);

create table donations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id),
  donor_id uuid references donors (id),
  email text not null,
  name text,
  locale text not null check (locale in ('cs', 'en', 'uk')),
  is_anonymous boolean not null default false,
  email_consent boolean not null default false,
  receipt jsonb,                               -- údaje pro potvrzení o daru, pokud o něj dárce požádal
  amount bigint not null check (amount > 0),
  currency text not null check (currency in ('CZK', 'EUR')),
  amount_czk bigint check (amount_czk > 0),    -- skutečná částka v Kč, známá až po zaplacení
  refunded_czk bigint not null default 0 check (refunded_czk >= 0),
  provider text not null check (provider in ('demo', 'stripe')),
  payment_ref text unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (status = 'pending' or amount_czk is not null)
);
create index on donations (project_id, paid_at desc) where status = 'paid';

create table exchange_rates (
  day date primary key,
  eur_czk numeric(10, 4) not null check (eur_czk > 0)
);

create table admins (user_id uuid primary key);

-- ---------------------------------------------------------------- triggery

-- Změna stavu daru se promítne do částky u sbírky i do souhrnu dárce.
create function apply_donation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  old_czk bigint := 0; new_czk bigint := 0;
  old_n integer := 0;  new_n integer := 0;
begin
  if old.status = 'paid' then old_czk := old.amount_czk - old.refunded_czk; old_n := 1; end if;
  if new.status = 'paid' then new_czk := new.amount_czk - new.refunded_czk; new_n := 1; end if;

  if new.status = 'paid' and old.status = 'pending' then
    insert into donors as d (email, name, locale, email_consent, email_consent_at, first_donation_at)
    values (new.email, new.name, new.locale, new.email_consent,
            case when new.email_consent then now() end, now())
    on conflict (email) do update set
      name = coalesce(excluded.name, d.name),
      locale = excluded.locale,
      email_consent = d.email_consent or excluded.email_consent,
      email_consent_at = coalesce(d.email_consent_at, excluded.email_consent_at)
    returning id into new.donor_id;
    new.paid_at := now();
  end if;

  if old_czk <> new_czk or old_n <> new_n then
    update projects set web_czk = web_czk - old_czk + new_czk,
                        web_donations = web_donations - old_n + new_n
      where id = new.project_id;
    update donors set total_donated_czk = total_donated_czk - old_czk + new_czk,
                      donation_count = donation_count - old_n + new_n,
                      last_donation_at = case when new_n > old_n then now() else last_donation_at end
      where id = new.donor_id;
  end if;
  return new;
end $$;

create trigger donation_changed before update on donations
  for each row execute function apply_donation();

-- ---------------------------------------------------------------- veřejné čtení

create function project_card(p projects) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'title', p.title, 'summary', p.summary, 'status', p.status,
    'goal', p.goal_czk, 'raised', p.opening_czk + p.web_czk,
    'donors', p.opening_donors + p.web_donations,
    'cover', p.cover_image, 'variableSymbol', p.variable_symbol)
$$;

create function public_projects() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(project_card(p) order by p.status, p.sort, p.created_at), '[]')
  from projects p where p.status in ('active', 'completed')
$$;

-- Z darů ven jde jen jméno, částka a datum. E-mail nikdy.
create function public_project(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select project_card(p) || jsonb_build_object(
    'description', p.description,
    'budget', p.budget,
    'updates', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', u.id, 'date', u.published_on, 'title', u.title, 'body', u.body)
        order by u.published_on desc), '[]') from project_updates u where u.project_id = p.id),
    'recent', (select coalesce(jsonb_agg(r.x), '[]') from (
        select jsonb_build_object(
          'name', case when d.is_anonymous then null else nullif(trim(d.name), '') end,
          'amount', d.amount, 'currency', d.currency) as x
        from donations d where d.project_id = p.id and d.status = 'paid'
        order by d.paid_at desc limit 5) r))
  from projects p where p.slug = p_slug and p.status in ('active', 'completed')
$$;

create function public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'raised', coalesce(sum(opening_czk + web_czk), 0),
    'donors', coalesce(sum(opening_donors + web_donations), 0),
    'completed', count(*) filter (where status = 'completed'))
  from projects where status in ('active', 'completed')
$$;

create function current_rate() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('day', day, 'eurCzk', eur_czk::float8)
  from exchange_rates order by day desc limit 1
$$;

-- ---------------------------------------------------------------- jen server (service_role)

create function create_donation(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare new_id uuid;
begin
  insert into donations (project_id, email, name, locale, is_anonymous, email_consent, receipt,
                         amount, currency, provider)
  select pr.id, lower(trim(p ->> 'email')), nullif(trim(p ->> 'name'), ''), p ->> 'locale',
         coalesce((p ->> 'anonymous')::boolean, false), coalesce((p ->> 'consent')::boolean, false),
         nullif(p -> 'receipt', 'null'::jsonb), (p ->> 'amount')::bigint, p ->> 'currency', p ->> 'provider'
  from projects pr where pr.slug = p ->> 'slug' and pr.status = 'active'
  returning id into new_id;
  if new_id is null then raise exception 'project_not_active'; end if;
  return jsonb_build_object('id', new_id);
end $$;

-- Bezpečné při opakovaném volání: Stripe může stejnou zprávu poslat víckrát.
-- Vrátí dar jen poprvé, takže se e-mail neposílá dvakrát.
create function mark_donation_paid(p_id uuid, p_ref text, p_amount_czk bigint) returns jsonb
language plpgsql set search_path = public as $$
declare d donations;
begin
  update donations set status = 'paid', payment_ref = p_ref, amount_czk = p_amount_czk
    where id = p_id and status = 'pending' returning * into d;
  if d.id is null then return null; end if;
  return (select jsonb_build_object('id', d.id, 'email', d.email, 'name', d.name, 'locale', d.locale,
      'amount', d.amount, 'currency', d.currency, 'projectTitle', p.title, 'slug', p.slug,
      'donationCount', o.donation_count, 'wantsReceipt', d.receipt is not null)
    from projects p, donors o where p.id = d.project_id and o.id = d.donor_id);
end $$;

-- p_refunded a p_total jsou v měně platby; do Kč se přepočte poměrem.
create function mark_donation_refunded(p_ref text, p_refunded bigint, p_total bigint) returns jsonb
language plpgsql set search_path = public as $$
declare changed uuid;
begin
  update donations set
      refunded_czk = least(amount_czk, round(amount_czk::numeric * p_refunded / p_total)::bigint),
      status = case when p_refunded >= p_total then 'refunded' else status end
    where payment_ref = p_ref and status = 'paid' returning id into changed;
  return to_jsonb(changed is not null);
end $$;

create function donation_result(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('id', d.id, 'status', d.status, 'name', d.name, 'email', d.email,
      'amount', d.amount, 'currency', d.currency, 'provider', d.provider, 'project', project_card(p))
  from donations d join projects p on p.id = d.project_id where d.id = p_id
$$;

create function admin_projects() returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(project_card(p) order by p.sort, p.created_at), '[]') from projects p
$$;

create function admin_project(p_id uuid) returns jsonb
language sql stable set search_path = public as $$
  select project_card(p) || jsonb_build_object('description', p.description, 'budget', p.budget,
    'openingCzk', p.opening_czk, 'openingDonors', p.opening_donors, 'sort', p.sort,
    'updates', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'date', u.published_on,
      'title', u.title, 'body', u.body) order by u.published_on desc), '[]')
      from project_updates u where u.project_id = p.id))
  from projects p where p.id = p_id
$$;

create function admin_save_project(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare pid uuid := nullif(p ->> 'id', '')::uuid;
begin
  if pid is null then
    insert into projects (slug, title, goal_czk) values (p ->> 'slug', p -> 'title', (p ->> 'goal')::bigint)
    returning id into pid;
  end if;
  update projects set
    slug = p ->> 'slug', title = p -> 'title', summary = p -> 'summary',
    description = p -> 'description', budget = p -> 'budget',
    goal_czk = (p ->> 'goal')::bigint,
    opening_czk = (p ->> 'openingCzk')::bigint, opening_donors = (p ->> 'openingDonors')::integer,
    status = p ->> 'status', cover_image = nullif(p ->> 'cover', ''),
    variable_symbol = nullif(p ->> 'variableSymbol', ''), updated_at = now()
  where id = pid;
  if not found then raise exception 'project_not_found'; end if;
  return jsonb_build_object('id', pid);
end $$;

create function admin_add_update(p jsonb) returns jsonb
language sql set search_path = public as $$
  insert into project_updates (project_id, published_on, title, body)
  values ((p ->> 'projectId')::uuid, (p ->> 'date')::date, p -> 'title', p -> 'body')
  returning jsonb_build_object('id', id)
$$;

create function admin_delete_update(p_id uuid) returns jsonb
language sql set search_path = public as $$
  delete from project_updates where id = p_id returning jsonb_build_object('id', id)
$$;

create function admin_donations(p_limit integer default 200) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select jsonb_build_object('id', d.id, 'createdAt', d.created_at, 'name', d.name, 'email', d.email,
      'amount', d.amount, 'currency', d.currency, 'amountCzk', d.amount_czk, 'status', d.status,
      'provider', d.provider, 'anonymous', d.is_anonymous, 'wantsReceipt', d.receipt is not null,
      'project', p.title ->> 'cs') as j
    from donations d join projects p on p.id = d.project_id
    order by d.created_at desc limit p_limit) x
$$;

create function is_admin(p_user uuid) returns jsonb
language sql stable set search_path = public as $$
  select to_jsonb(exists (select 1 from admins where user_id = p_user))
$$;

-- ---------------------------------------------------------------- oprávnění

alter table projects enable row level security;
alter table project_updates enable row level security;
alter table donors enable row level security;
alter table donations enable row level security;
alter table exchange_rates enable row level security;
alter table admins enable row level security;
-- Záměrně žádné RLS politiky: přímo do tabulek se zvenku nedostane nikdo.
-- Návštěvník má jen čtyři čtecí funkce, všechno ostatní volá server.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public_projects(), public_project(text), public_stats(), current_rate()
  to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- I funkce přidané v dalších migracích začnou zamčené.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
