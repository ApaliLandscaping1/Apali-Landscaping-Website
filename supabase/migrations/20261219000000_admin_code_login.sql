-- Owner code sign-in for /admin. The code itself is never stored in the repository:
-- only a bcrypt hash lives in admin_settings. To set or change the code, run in the SQL editor:
--   insert into public.admin_settings (id, code_hash) values (1, extensions.crypt('NEWCODE', extensions.gen_salt('bf', 10)))
--   on conflict (id) do update set code_hash = excluded.code_hash;
create extension if not exists pgcrypto with schema extensions;

create table public.admin_settings (
  id int primary key default 1 check (id = 1),
  code_hash text not null,
  login_email text not null default 'aidan@apalilandscaping.com'
);
alter table public.admin_settings enable row level security; -- no policies: only the service role reads it

create table public.admin_login_attempts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip text not null,
  ok boolean not null
);
create index admin_login_attempts_ip_time_idx on public.admin_login_attempts (ip, created_at desc);
alter table public.admin_login_attempts enable row level security; -- no policies

-- Checks a code against the stored hash. Callable by the service role only (the admin-login edge function).
create function public.check_admin_code(p_code text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admin_settings
    where id = 1 and code_hash = extensions.crypt(p_code, code_hash)
  );
$$;
revoke all on function public.check_admin_code(text) from public, anon, authenticated;
grant execute on function public.check_admin_code(text) to service_role;
