-- Video scripts (Team HQ > Marketing > Video scripts): one row per reel, grouped by posting date.
-- Each reel has a mind map of steps (Plan, Film, Edit, Post, Results) that the team checks off.
-- Steps are their own rows so two people ticking at once never overwrite each other.

create table public.reels (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.team_members (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  post_on date,                                   -- posting date: the folder the reel sits in (null = no date yet)
  hook text check (hook is null or char_length(hook) <= 600),
  beats jsonb not null default '[]'::jsonb check (jsonb_typeof(beats) = 'array'),   -- [{time, screen, voice}]
  clips jsonb not null default '[]'::jsonb check (jsonb_typeof(clips) = 'array'),   -- [{beat, label, url}]
  caption text check (caption is null or char_length(caption) <= 4000),
  hashtags text check (hashtags is null or char_length(hashtags) <= 1000),
  checks text check (checks is null or char_length(checks) <= 4000),               -- honesty checks before posting
  results jsonb not null default '{}'::jsonb check (jsonb_typeof(results) = 'object'), -- {d1:{views,...}, d7:{...}}
  notes text check (notes is null or char_length(notes) <= 4000)
);
alter table public.reels enable row level security;
grant select, insert, update, delete on public.reels to authenticated;
create policy "admins all" on public.reels for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create index reels_post_on on public.reels (post_on desc nulls first);

create table public.reel_steps (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null references public.reels (id) on delete cascade,
  branch text not null check (branch in ('plan', 'film', 'edit', 'post', 'results')),
  label text not null check (char_length(label) between 1 and 160),
  sort int not null default 0,
  done_at timestamptz,
  done_by uuid references public.team_members (id) on delete set null
);
alter table public.reel_steps enable row level security;
grant select, insert, update, delete on public.reel_steps to authenticated;
create policy "admins all" on public.reel_steps for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create index reel_steps_reel on public.reel_steps (reel_id, branch, sort);

-- The first reel: gas blowers vs. Apali (posting date not set yet).
with r as (
  insert into public.reels (title, hook, beats, clips, caption, hashtags, checks)
  values (
    'Gas blowers vs. Apali',
    'Muted reveal: a gas blower blasting, then a hard cut to silence and birdsong.',
    '[
      {"time":"0–3s","screen":"Gas blower at full blast, then a hard cut to silence and birdsong","voice":"Text: \"Your neighbor''s landscaper vs. us.\""},
      {"time":"3–8s","screen":"Gas blower close-up","voice":"\"One hour of a gas blower makes as much smog as driving 1,100 miles.\""},
      {"time":"8–14s","screen":"Crew with EGO gear; leaves left in a bed next to a clean lawn","voice":"\"At Apali, everything runs on batteries. No exhaust, way less noise, and leaves stay in your beds for wildlife.\""},
      {"time":"14–17s","screen":"End card: logo, @apali.atl","voice":"\"Quiet by design. Decatur, GA.\""}
    ]'::jsonb,
    '[
      {"beat":"0–3s","label":"Leaf blower, gasoline engine (Pixabay)","url":"https://pixabay.com/videos/leaf-blower-gasoline-engine-137131/"},
      {"beat":"0–3s","label":"Robin singing in a garden (Pixabay)","url":"https://pixabay.com/videos/robin-bird-singing-songbird-garden-20800/"},
      {"beat":"3–8s","label":"Man cleaning road with leaf blower (Pexels)","url":"https://www.pexels.com/video/man-cleaning-road-with-leaf-blower-14471303/"},
      {"beat":"8–14s","label":"Film it on a real job","url":""},
      {"beat":"14–17s","label":"Apali logo or the Quiet by Design hoodie mockup","url":""}
    ]'::jsonb,
    'Your yard shouldn''t sound like a construction site. Gas blowers pump out smog, noise that carries for blocks, and 200 mph winds through the habitat in your yard. At Apali, every tool we run is battery-powered. Quiet by design. Serving Decatur & Atlanta. Link in bio for a quote.',
    '#decaturga #atlantalandscaping #electriclandscaping #leavetheleaves #nativeplants',
    'Say "smog" on screen, not "carbon": the CARB 1,100-mile figure counts smog-forming pollution, not CO2.
"We leave the leaves" is backed by practice: leaves stay in beds; we clear them only from grass and hard surfaces.
Keep claims about our equipment: "no exhaust from our equipment" is true; "zero-emission company" is not (the truck runs on gas).'
  )
  returning id
)
insert into public.reel_steps (reel_id, branch, label, sort)
select r.id, s.branch, s.label, s.sort from r, (values
  ('plan', 'Pick the hook', 1), ('plan', 'Write the script', 2), ('plan', 'Fact-check every claim', 3), ('plan', 'Both founders approve', 4),
  ('film', 'Gas blower blasting + cut to birdsong', 1), ('film', 'Gas blower close-up', 2), ('film', 'Crew with EGO gear', 3), ('film', 'Leaves in a bed next to a clean lawn', 4), ('film', 'End card', 5),
  ('edit', 'Rough cut to time', 1), ('edit', 'On-screen text', 2), ('edit', 'Sound and music', 3), ('edit', 'Crop to 9:16', 4), ('edit', 'Cover frame', 5),
  ('post', 'Caption and hashtags', 1), ('post', 'Posted to @apali.atl', 2), ('post', 'Shared to story', 3),
  ('results', '24-hour numbers', 1), ('results', '7-day numbers', 2)
) as s (branch, label, sort);
