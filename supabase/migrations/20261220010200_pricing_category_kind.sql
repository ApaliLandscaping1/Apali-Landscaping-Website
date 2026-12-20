-- What a category counts as for the minimum: 'trip' lines (setup, pickup, delivery, dump, pass-through) go with any job;
-- a job whose other lines are all 'mowing' uses the mowing minimum instead of the job minimum.
alter table public.pricing_categories add column kind text not null default 'work' check (kind in ('trip', 'mowing', 'work'));
update public.pricing_categories set kind = 'trip' where name = 'General';
update public.pricing_categories set kind = 'mowing' where name = 'Mowing & lawn care';
