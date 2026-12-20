-- Pricing in Team HQ: the "Apali pricing and crew pay model" Sheet, as tables.
-- Rates, labor rates by category, crew tiers and overhead are editable in Team HQ; every quote is worked out
-- in the browser from these (admin-pricing.js), and a saved quote keeps the rates it used.

create function public.admin_policies(t text) returns void
language plpgsql set search_path = ''
as $$
begin
  execute format('alter table public.%I enable row level security', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  execute format('create policy "admins all" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
end;
$$;
revoke all on function public.admin_policies(text) from public, anon, authenticated;

-- settings that every quote uses (one row)
alter table public.business_settings
  add column min_job numeric(8,2) not null default 50 check (min_job >= 0),
  add column round_to numeric(8,2) not null default 5 check (round_to > 0),
  add column default_crew int not null default 2 check (default_crew between 1 and 20),
  add column min_wage numeric(8,2) not null default 7.25 check (min_wage >= 0),
  add column billable_hours numeric(8,1) not null default 100 check (billable_hours > 0),
  add column kept_pct numeric(5,4) not null default 0.25 check (kept_pct between 0 and 1);
update public.business_settings set mowing_minimum = 45, bagging_fee = 5 where id = 1;

create table public.pricing_categories (
  name text primary key check (char_length(name) between 1 and 60),
  labor_rate numeric(8,2) not null check (labor_rate >= 0),
  crew_pct numeric(5,4) not null check (crew_pct between 0 and 1),
  sort int not null default 0
);
select public.admin_policies('pricing_categories');

create table public.pricing_rates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  category text not null references public.pricing_categories (name) on update cascade,
  unit text not null default 'each' check (char_length(unit) between 1 and 60),
  mh_per_unit numeric(10,4) not null default 0 check (mh_per_unit >= 0),
  material text check (material is null or char_length(material) <= 80),
  material_cost numeric(10,2) not null default 0 check (material_cost >= 0),
  markup numeric(6,4) not null default 0 check (markup >= 0),
  disposal numeric(10,2) not null default 0 check (disposal >= 0),
  notes text check (notes is null or char_length(notes) <= 600),
  active boolean not null default true,
  sort int not null default 0
);
select public.admin_policies('pricing_rates');

create table public.crew_tiers (
  name text primary key check (char_length(name) between 1 and 40),
  weight numeric(5,2) not null check (weight > 0),
  description text check (description is null or char_length(description) <= 200),
  sort int not null default 0
);
select public.admin_policies('crew_tiers');

create table public.overhead_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  monthly_cost numeric(10,2) not null default 0 check (monthly_cost >= 0),
  notes text check (notes is null or char_length(notes) <= 300),
  sort int not null default 0
);
select public.admin_policies('overhead_items');

create table public.overhead_equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  cost numeric(10,2) not null default 0 check (cost >= 0),
  life_months int not null default 36 check (life_months > 0),
  sort int not null default 0
);
select public.admin_policies('overhead_equipment');

-- each person's tier for crew pay, and the founders' share of monthly profit
alter table public.team_members
  add column tier text references public.crew_tiers (name) on update cascade on delete set null,
  add column profit_share numeric(5,4) not null default 0 check (profit_share between 0 and 1);
grant select (tier, profit_share) on public.team_members to authenticated;
grant insert (tier, profit_share) on public.team_members to authenticated;
grant update (tier, profit_share) on public.team_members to authenticated;

-- saved quotes, attached to a request or a job; lines keep the rates they were priced with
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.team_members (id) on delete set null,
  request_id uuid references public.quote_requests (id) on delete set null,
  job_id uuid references public.jobs (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  title text check (title is null or char_length(title) <= 160),
  crew_size int not null default 2 check (crew_size between 1 and 20),
  bagging boolean not null default false,
  override_price numeric(10,2) check (override_price is null or override_price >= 0),
  lines jsonb not null default '[]' check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) <= 200),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object'),
  price numeric(10,2) not null default 0,
  crew_pool numeric(10,2) not null default 0,
  materials_cost numeric(10,2) not null default 0,
  man_hours numeric(10,2) not null default 0,
  notes text check (notes is null or char_length(notes) <= 2000)
);
create index quotes_request_idx on public.quotes (request_id);
create index quotes_job_idx on public.quotes (job_id);
select public.admin_policies('quotes');

-- what a job pays out: the crew pool, materials and the split between the crew
alter table public.jobs
  add column quote_id uuid references public.quotes (id) on delete set null,
  add column crew_pool numeric(10,2),
  add column materials_cost numeric(10,2),
  add column crew_split jsonb not null default '[]' check (jsonb_typeof(crew_split) = 'array');

drop function public.admin_policies(text);

