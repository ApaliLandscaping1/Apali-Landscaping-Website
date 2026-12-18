create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  service text not null check (char_length(service) between 1 and 80),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) <= 200),
  phone text check (phone is null or char_length(phone) <= 30),
  source_page text,
  email_sent boolean not null default false,
  text_sent boolean not null default false,
  constraint quote_requests_contact check (email is not null or phone is not null)
);
comment on table public.quote_requests is 'Quote requests from the apalilandscaping.com form. Written only by the submit-quote edge function.';
alter table public.quote_requests enable row level security;
-- No policies: the public (anon) key can neither read nor write. The edge function writes with the service role.
create index quote_requests_created_at_idx on public.quote_requests (created_at desc);
