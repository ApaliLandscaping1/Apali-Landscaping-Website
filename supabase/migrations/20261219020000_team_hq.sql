-- Team HQ: the full admin. Per-person owner/crew codes, customers, jobs, services and pricing,
-- availability, time off, expenses (with receipt photos), equipment, door-to-door, and finance.
-- Every table: row level security on, and only active team members (is_admin()) can read or write.

-- ---------- team and sign-in ----------
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80),
  title text check (title is null or char_length(title) <= 120),
  login_email text not null unique check (login_email = lower(login_email)), -- Supabase Auth identity, never emailed
  email text check (email is null or char_length(email) <= 200),            -- contact email, optional
  phone text check (phone is null or char_length(phone) <= 30),
  is_owner boolean not null default false,
  active boolean not null default true,
  sort int not null default 100,
  code_hash text                                                            -- bcrypt; never readable by the browser
);
alter table public.team_members enable row level security;

-- Seed the team. The owner keeps the code already set for /admin.
insert into public.team_members (name, title, login_email, email, phone, is_owner, sort, code_hash)
select 'Aidan', 'Co-Founder, Finance Operations and Design Head', 'aidan@apalilandscaping.com', 'aidan@apalilandscaping.com', '+14042135373', true, 1, s.code_hash
from public.admin_settings s where s.id = 1;
insert into public.team_members (name, title, login_email, sort) values
  ('Asher', 'Co-Founder, Client Operations and Marketing Head', 'asher@team.apalilandscaping.com', 2),
  ('Lexi Fumbanks', 'Marketing Director', 'lexi@team.apalilandscaping.com', 3),
  ('June Setser', 'Marketing Manager', 'june@team.apalilandscaping.com', 4);

-- Anyone on the active team is an admin (everyone sees everything for now).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where active and login_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create function public.my_member_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.team_members where active and login_email = lower(coalesce(auth.jwt() ->> 'email', '')) limit 1;
$$;
revoke all on function public.my_member_id() from public, anon;
grant execute on function public.my_member_id() to authenticated;

-- The browser may read and edit everything except code_hash.
grant select (id, created_at, name, title, login_email, email, phone, is_owner, active, sort) on public.team_members to authenticated;
grant insert (name, title, login_email, email, phone, active, sort) on public.team_members to authenticated;
grant update (name, title, email, phone, active, sort) on public.team_members to authenticated;
create policy "team read" on public.team_members for select to authenticated using ((select public.is_admin()));
create policy "team add" on public.team_members for insert to authenticated with check ((select public.is_admin()));
create policy "team edit" on public.team_members for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()) and (active or not is_owner));

-- Match a code to a person (service role only: used by the admin-login edge function).
create function public.match_member_code(p_code text) returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.team_members
  where active and code_hash is not null and code_hash = extensions.crypt(p_code, code_hash)
  limit 1;
$$;
revoke all on function public.match_member_code(text) from public, anon, authenticated;
grant execute on function public.match_member_code(text) to service_role;

-- Set or clear someone's code from the Team page. Codes are 4 to 8 digits and must be unique.
create function public.set_member_code(p_member uuid, p_code text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_code is null or p_code = '' then
    if exists (select 1 from public.team_members where id = p_member and is_owner) then
      raise exception 'The owner always keeps a code';
    end if;
    update public.team_members set code_hash = null where id = p_member;
    return;
  end if;
  if p_code !~ '^[0-9]{4,8}$' then raise exception 'Use 4 to 8 digits'; end if;
  if exists (select 1 from public.team_members
             where id <> p_member and code_hash is not null and code_hash = extensions.crypt(p_code, code_hash)) then
    raise exception 'Someone already uses that code';
  end if;
  update public.team_members set code_hash = extensions.crypt(p_code, extensions.gen_salt('bf', 10)) where id = p_member;
end;
$$;
revoke all on function public.set_member_code(uuid, text) from public, anon;
grant execute on function public.set_member_code(uuid, text) to authenticated;

create function public.member_has_code() returns table (id uuid, has_code boolean)
language sql stable security definer set search_path = ''
as $$ select id, code_hash is not null from public.team_members where public.is_admin(); $$;
revoke all on function public.member_has_code() from public, anon;
grant execute on function public.member_has_code() to authenticated;

-- The single shared code from the first version is replaced by per-person codes.
drop function public.check_admin_code(text);
drop table public.admin_settings;
drop table public.admin_users;

-- Helper: one policy set for a table that admins fully manage.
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

-- ---------- business settings and services ----------
create table public.business_settings (
  id int primary key default 1 check (id = 1),
  hourly_rate numeric(8,2) not null default 40,
  mowing_minimum numeric(8,2) not null default 40,
  bagging_fee numeric(8,2) not null default 5,
  updated_at timestamptz
);
insert into public.business_settings (id) values (1);
select public.admin_policies('business_settings');

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text check (description is null or char_length(description) <= 400),
  pricing text not null default 'quoted' check (pricing in ('quoted', 'hourly', 'minimum', 'flat')),
  price_from numeric(10,2),
  price_to numeric(10,2),
  est_hours numeric(5,2),
  notes text check (notes is null or char_length(notes) <= 400),
  active boolean not null default true,
  sort int not null default 100
);
insert into public.services (name, description, pricing, price_from, notes, sort) values
  ('Natural gardens', 'New beds built around native plants: plan, plant, mulch and edge.', 'quoted', null, null, 1),
  ('Hardscapes', 'Stone paths, stepping stones, paver walks, patios and borders.', 'quoted', null, null, 2),
  ('Ongoing care', 'Weekly or bi-weekly mowing, edging and blowing.', 'minimum', 40, 'Bagging adds $5.', 3),
  ('Fall cleanup', 'Full leaf clearing from lawns, beds and paths.', 'hourly', null, null, 4),
  ('Hedge trimming', 'Shrubs and hedges shaped by hand, clippings cleared.', 'hourly', null, null, 5),
  ('Mulch and pine straw', 'Fresh mulch or pine straw for beds and tree rings.', 'quoted', null, 'Pricing formula to be set.', 6);
select public.admin_policies('services');

-- ---------- customers, requests, jobs ----------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  phone text check (phone is null or char_length(phone) <= 30),
  email text check (email is null or char_length(email) <= 200),
  address text check (address is null or char_length(address) <= 300),
  source text check (source is null or char_length(source) <= 60),
  notes text check (notes is null or char_length(notes) <= 4000)
);
create index customers_name_idx on public.customers (lower(name));
select public.admin_policies('customers');

alter table public.quote_requests
  add column customer_id uuid references public.customers (id) on delete set null,
  add column source text not null default 'Website' check (char_length(source) <= 60),
  add column next_action text check (next_action is null or char_length(next_action) <= 200),
  add column next_action_at timestamptz,
  add column quote_amount numeric(10,2),
  add column address text check (address is null or char_length(address) <= 300);
grant insert (service, name, email, phone, source, status, notes, next_action, next_action_at, quote_amount, address, customer_id) on public.quote_requests to authenticated;
grant update (status, notes, updated_at, customer_id, source, next_action, next_action_at, quote_amount, address, name, email, phone, service) on public.quote_requests to authenticated;
grant delete on public.quote_requests to authenticated;
create policy "admins add requests" on public.quote_requests for insert to authenticated with check ((select public.is_admin()));
create policy "admins delete requests" on public.quote_requests for delete to authenticated using ((select public.is_admin()));
-- Website requests have service names from the form; manual leads may use any service name.
alter table public.quote_requests drop constraint if exists quote_requests_contact;
alter table public.quote_requests add constraint quote_requests_contact check (email is not null or phone is not null or source <> 'Website');

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid references public.customers (id) on delete set null,
  request_id uuid references public.quote_requests (id) on delete set null,
  service_id uuid references public.services (id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  scheduled_on date,
  start_time time,
  end_time time,
  status text not null default 'scheduled' check (status in ('scheduled', 'confirmed', 'in_progress', 'done', 'cancelled')),
  price numeric(10,2),
  paid boolean not null default false,
  crew uuid[] not null default '{}',
  address text check (address is null or char_length(address) <= 300),
  notes text check (notes is null or char_length(notes) <= 4000)
);
create index jobs_scheduled_idx on public.jobs (scheduled_on);
select public.admin_policies('jobs');

-- ---------- team time ----------
create table public.availability (
  member_id uuid not null references public.team_members (id) on delete cascade,
  day date not null,
  status text not null check (status in ('available', 'prefer', 'unavailable')),
  note text check (note is null or char_length(note) <= 200),
  primary key (member_id, day)
);
select public.admin_policies('availability');

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  member_id uuid not null references public.team_members (id) on delete cascade,
  start_on date not null,
  end_on date not null check (end_on >= start_on),
  reason text check (reason is null or char_length(reason) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined'))
);
select public.admin_policies('time_off');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  member_id uuid references public.team_members (id) on delete set null,
  spent_on date not null default current_date,
  vendor text not null check (char_length(vendor) between 1 and 120),
  category text not null default 'supplies' check (category in ('supplies', 'fuel and charging', 'equipment', 'repairs', 'plants and materials', 'marketing', 'other')),
  amount numeric(10,2) not null check (amount >= 0),
  reimburse boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'declined')),
  receipt_path text,
  notes text check (notes is null or char_length(notes) <= 1000)
);
select public.admin_policies('expenses');

-- ---------- equipment and door to door ----------
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  kind text not null default 'other' check (kind in ('mower', 'trimmer', 'blower', 'edger', 'hedge trimmer', 'battery', 'charger', 'trailer', 'other')),
  model text check (model is null or char_length(model) <= 120),
  status text not null default 'ready' check (status in ('ready', 'charging', 'needs repair', 'retired')),
  last_service_on date,
  notes text check (notes is null or char_length(notes) <= 1000)
);
select public.admin_policies('equipment');

create table public.door_knocks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  member_id uuid references public.team_members (id) on delete set null,
  address text not null check (char_length(address) between 1 and 300),
  result text not null check (result in ('no answer', 'declined', 'interested', 'booked', 'no soliciting')),
  notes text check (notes is null or char_length(notes) <= 1000)
);
create index door_knocks_created_idx on public.door_knocks (created_at desc);
select public.admin_policies('door_knocks');

drop function public.admin_policies(text);

-- ---------- receipt photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']);
create policy "admins read receipts" on storage.objects for select to authenticated using (bucket_id = 'receipts' and (select public.is_admin()));
create policy "admins add receipts" on storage.objects for insert to authenticated with check (bucket_id = 'receipts' and (select public.is_admin()));
create policy "admins remove receipts" on storage.objects for delete to authenticated using (bucket_id = 'receipts' and (select public.is_admin()));
