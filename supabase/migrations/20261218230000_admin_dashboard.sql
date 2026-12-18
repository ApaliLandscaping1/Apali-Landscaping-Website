-- Admin dashboard: request status/notes, an admin allow-list, and cookie-free page view counting.

-- 1. Track where each quote request stands.
alter table public.quote_requests
  add column status text not null default 'new'
    check (status in ('new', 'contacted', 'quoted', 'won', 'lost')),
  add column notes text check (notes is null or char_length(notes) <= 2000),
  add column updated_at timestamptz;

-- 2. Who may sign in to the dashboard. Only the database owner can change this list.
create table public.admin_users (
  email text primary key check (email = lower(email))
);
alter table public.admin_users enable row level security;
insert into public.admin_users (email) values ('aidan@apalilandscaping.com');

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 3. Admins can read requests and change only status and notes.
grant select on public.quote_requests to authenticated;
grant update (status, notes, updated_at) on public.quote_requests to authenticated;
create policy "admins read requests" on public.quote_requests
  for select to authenticated using ((select public.is_admin()));
create policy "admins update requests" on public.quote_requests
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- 4. Page views: no cookies, no IP addresses, just page, referring site, device type and day.
create table public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null check (char_length(path) <= 200),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 200),
  device text not null check (device in ('mobile', 'tablet', 'desktop')),
  new_session boolean not null default false
);
create index page_views_created_at_idx on public.page_views (created_at desc);
alter table public.page_views enable row level security;
grant select on public.page_views to authenticated;
create policy "admins read views" on public.page_views
  for select to authenticated using ((select public.is_admin()));

-- The site records a view through this function only; nobody can write the table directly.
create function public.track_view(p_path text, p_referrer text, p_device text, p_new_session boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ref text := nullif(lower(substring(coalesce(p_referrer, '') from '^https?://(?:www\.)?([^/:?#]+)')), '');
begin
  if ref in ('apalilandscaping.com', 'apalilandscaping1.github.io', 'localhost') then ref := null; end if;
  insert into public.page_views (path, referrer_host, device, new_session)
  values (
    left(coalesce(nullif(p_path, ''), '/'), 200),
    left(ref, 200),
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device else 'desktop' end,
    coalesce(p_new_session, false)
  );
end;
$$;
revoke all on function public.track_view(text, text, text, boolean) from public;
grant execute on function public.track_view(text, text, text, boolean) to anon, authenticated;
