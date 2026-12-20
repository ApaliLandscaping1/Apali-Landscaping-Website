-- Starting values, copied from the "Apali pricing and crew pay model" Sheet (revision 6).
insert into public.pricing_categories (name, labor_rate, crew_pct, sort) values
('General', 45, 0.4, 0),
('Mowing & lawn care', 40, 0.4, 1),
('Cleanups & weeding', 45, 0.4, 2),
('Mulch, pine straw & beds', 45, 0.4, 3),
('Hedges & shrubs', 50, 0.4, 4),
('Seeding & aeration', 45, 0.4, 5),
('Junk & debris removal', 50, 0.35, 6),
('Native gardens', 55, 0.45, 7),
('Hardscapes', 60, 0.45, 8),
('Design & consult', 60, 0.5, 9);

insert into public.pricing_rates (name, category, unit, mh_per_unit, material, material_cost, markup, disposal, notes, sort) values
('Site setup & load-out', 'General', 'per visit', 0.25, null, 0, 0, 0, 'ESTIMATE: 2 people, about 8 minutes each to unload and reload gear.', 0),
('Material pickup run', 'General', 'per Tacoma trip', 1, null, 0, 0, 0, 'ESTIMATE: round trip to the supplier plus loading. The Tacoma''s 1,155 lb payload (riders included) carries about 1 cu yd of mulch or 0.4 ton of stone per trip.', 1),
('Bulk delivery fee', 'General', 'per delivery', 0, 'Supplier delivery', 60, 0, 0, 'ESTIMATE: ask the supplier. Delivery usually beats 3+ pickup runs.', 2),
('Dump run (yard debris)', 'General', 'per Tacoma load', 1, null, 0, 0, 45, 'DeKalb 2026 fees: small loads $16.50-$83.53 by weight, $99.80/ton above that. Central Transfer Station (Decatur) takes yard waste; Seminole Road Landfill takes construction debris.', 3),
('Other cost (pass-through)', 'General', 'per $1', 0, 'At cost', 1, 0, 0, 'Type the dollar amount as the Qty (permits, rentals not listed).', 4),
('Mow, trim & blow', 'Mowing & lawn care', 'per 1,000 sq ft of turf', 0.2, null, 0, 0, 0, 'SingleOps all-in default: 5,000 sq ft per hour with a 21-inch mower.', 5),
('Edging (existing edge)', 'Mowing & lawn care', 'per 100 lin ft', 0.03, null, 0, 0, 0, 'SingleOps: about 4,000 lin ft per hour on a soft edge.', 6),
('Leaf / yard cleanup', 'Cleanups & weeding', 'per 1,000 sq ft', 0.4, 'Paper yard bags', 1.4, 0.3, 0, 'SynkedUP: 2,000-6,000 sq ft per man-hour; set toward the slow end for oak-heavy Decatur yards. Bags ESTIMATE: about 2 per 1,000 sq ft at $0.70. Add dump runs.', 7),
('Bed weeding', 'Cleanups & weeding', 'per 100 sq ft', 0.4, null, 0, 0, 0, 'ESTIMATE.', 8),
('Mulch, bulk', 'Mulch, pine straw & beds', 'per cu yd', 0.45, 'Hardwood mulch (bulk)', 35, 0.3, 0, 'CyanBuild 3-5 cu yd per man-hour; SingleOps 2.5 per hour. 1 cu yd covers 162 sq ft at 2 in or 108 sq ft at 3 in. Cost: MulchMound $32-52/cu yd. Add pickup runs or a delivery fee.', 9),
('Mulch, bagged', 'Mulch, pine straw & beds', 'per 2 cu ft bag', 0.035, 'Bagged mulch', 3.5, 0.3, 0, '13.5 bags = 1 cu yd. Bag price ESTIMATE: check Home Depot / Lowe''s.', 10),
('Pine straw', 'Mulch, pine straw & beds', 'per bale', 0.067, 'Longleaf pine straw', 5, 0.3, 0, 'GreenPal: a 2-person crew spreads 30-50 bales per hour; one bale covers about 35-50 sq ft. Cost: $4.75/bale, Master Landscape Supply (Dec 2026).', 11),
('Cut new bed edge (spade)', 'Mulch, pine straw & beds', 'per 100 lin ft', 1, null, 0, 0, 0, 'ESTIMATE.', 12),
('Shrub trim, small', 'Hedges & shrubs', 'each', 0.067, null, 0, 0, 0, 'SingleOps: 15 small shrubs per hour.', 13),
('Shrub trim, medium', 'Hedges & shrubs', 'each', 0.1, null, 0, 0, 0, 'SingleOps: 10 medium shrubs per hour.', 14),
('Shrub trim, large', 'Hedges & shrubs', 'each', 0.167, null, 0, 0, 0, 'SingleOps: 6 large shrubs per hour.', 15),
('Hedge trim', 'Hedges & shrubs', 'per 100 sq ft of hedge face', 0.067, null, 0, 0, 0, 'SingleOps: 1,500 sq ft of face per hour (regular); use 0.2 for overgrown hedges.', 16),
('Core aeration', 'Seeding & aeration', 'per 1,000 sq ft', 0.25, null, 0, 0, 0, 'ESTIMATE: real pace with a rental aerator, well below the 32,000 sq ft/hr spec.', 17),
('Core aerator rental', 'Seeding & aeration', 'per day', 0.5, 'Aerator rental', 95, 0, 0, 'ESTIMATE: check the Home Depot rental price. 0.5 man-hour covers pickup and return.', 18),
('Overseed fescue', 'Seeding & aeration', 'per 1,000 sq ft', 0.15, 'Tall fescue seed (6 lb)', 15.72, 0.3, 0, 'Seed: $131 per 50 lb bag at Home Depot (Oct 2026) = $2.62/lb. 6 lb per 1,000 sq ft is an ESTIMATE for overseeding.', 19),
('New lawn seeding (prep, seed, straw)', 'Seeding & aeration', 'per 1,000 sq ft', 2, 'Seed (8 lb), straw, starter fertilizer', 34, 0.3, 0, 'ESTIMATE for labor and straw/fertilizer. Add topsoil or compost as a custom cost if needed.', 20),
('Junk removal', 'Junk & debris removal', 'per Tacoma load (about 1 cu yd)', 1.5, null, 0, 0, 45, 'HomeGuide (2024): minimums $70-100; a quarter truckload $100-150. Disposal budget from the DeKalb fee schedule.', 21),
('Bed prep (clear, amend, shape)', 'Native gardens', 'per 100 sq ft', 1, 'Compost (about 0.6 cu yd)', 25, 0.3, 0, 'SynkedUP: 50-150 sq ft per man-hour of bed work. Compost cost ESTIMATE.', 22),
('Plant, 1-gallon', 'Native gardens', 'each', 0.1, '1-gal native plant', 18, 0.35, 0, 'ServeScape 1-gal natives $11-29 (most $17-21); Pro account takes 30% off orders of $500+. Planting time ESTIMATE for Georgia clay.', 23),
('Plant, 3-gallon', 'Native gardens', 'each', 0.25, '3-gal plant', 30, 0.35, 0, 'ServeScape 3-gal $35; Master Landscape Supply from $15. Planting time ESTIMATE.', 24),
('Plant, 7-gallon / small shrub', 'Native gardens', 'each', 0.5, '7-gal plant', 55, 0.35, 0, 'Master Landscape Supply 7-gal $45.75; plan $45-75. Planting time ESTIMATE.', 25),
('Design & layout time', 'Design & consult', 'per hour', 1, null, 0, 0, 0, 'Time spent measuring, sketching and planting plans.', 26),
('Paver patio (full install)', 'Hardscapes', 'per sq ft', 0.18, 'Pavers, base, sand', 5, 0.25, 0, 'Muthler Landscaping: 0.17 man-hours per sq ft by hand, 8 in base included. Material ESTIMATE: get a supplier quote.', 27),
('Flagstone patio, dry-laid', 'Hardscapes', 'per sq ft', 0.25, 'Flagstone and base', 6.5, 0.25, 0, 'ESTIMATE for labor and material.', 28),
('Gravel path, #57 stone, 3 in', 'Hardscapes', 'per sq ft', 0.06, '#57 stone and fabric', 1.75, 0.25, 0, 'About 70 sq ft per ton at 3 in. #57: $91/ton (MulchMound, 4-ton minimum, plus delivery) up to about $168/ton delivered. Labor ESTIMATE (hand excavation).', 29),
('River rock path, 3 in', 'Hardscapes', 'per sq ft', 0.06, 'River rock and fabric', 4.6, 0.25, 0, '1-2 in river rock about $314/ton delivered (HelloGravel, 3-ton minimum). Labor ESTIMATE.', 30),
('Stone fire pit (kit)', 'Hardscapes', 'each', 8, 'Fire pit kit', 450, 0.25, 0, 'Kits run $200-700 (HomeGuide). Labor ESTIMATE.', 31),
('Landscape edging (steel or plastic)', 'Hardscapes', 'per lin ft', 0.05, 'Edging', 2.5, 0.25, 0, 'ESTIMATE for labor and material.', 32),
('Retaining wall (block, hand-set)', 'Hardscapes', 'per face sq ft', 0.45, 'Block and gravel', 12, 0.25, 0, 'Muthler: 0.55 man-hours per face sq ft by hand. Material ESTIMATE.', 33);

insert into public.crew_tiers (name, weight, description, sort) values
('Trainee', 1.0, 'New; learning equipment and the basics', 0),
('Crew', 1.1, 'Works maintenance jobs without supervision', 1),
('Experienced', 1.2, 'Runs installs and trains newer crew', 2),
('Crew Lead', 1.3, 'Runs the site, the crew and the customer walk-through', 3),
('Hardscape Specialist', 1.4, 'Leads patios, walls, paths and fire pits', 4);

insert into public.overhead_items (name, monthly_cost, notes, sort) values
('Website', 20, null, 0),
('Google Workspace', 8.4, null, 1),
('Gas (Tacoma)', 100, null, 2),
('Bags & small supplies', 20, 'Runs higher in fall', 3),
('Insurance', 0, 'None listed yet. Price general liability and enter the premium here.', 4);

insert into public.overhead_equipment (name, cost, life_months, sort) values
('EGO blower', 400, 36, 0),
('EGO string trimmer', 400, 36, 1),
('EGO mower', 600, 36, 2),
('Rakes (2)', 40, 24, 3),
('Clippers & misc. tools', 200, 24, 4);

update public.team_members set tier = 'Crew Lead', profit_share = 0.5 where name in ('Aidan', 'Asher');
update public.team_members set tier = 'Trainee' where tier is null;
