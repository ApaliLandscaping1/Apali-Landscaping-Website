// node tests/pricing.test.mjs : checks admin-pricing.js against the figures the Sheet shows (revision 6).
import { readFileSync } from 'node:fs';
import { priceQuote, splitPool, overhead, monthlySplit, ceilTo } from '../admin-pricing.js';
const S = JSON.parse(readFileSync(new URL('./sheet-values.json', import.meta.url)));
const cats = Object.fromEntries(S.CATS.map(([n, r, p]) => [n, { labor_rate: r, crew_pct: p, kind: n === 'General' ? 'trip' : n === 'Mowing & lawn care' ? 'mowing' : 'work' }]));
const rate = Object.fromEntries(S.RATES.map(([name, category, unit, mh, , cost, markup, disposal]) => [name, { name, category, unit, mh, cost, markup, disposal, ...cats[category] }]));
const settings = { min_job: 50, mowing_minimum: 45, bagging_fee: 5, round_to: 5 };
const L = (o) => Object.entries(o).map(([n, qty]) => ({ ...rate[n], qty }));
let fails = 0;
const eq = (label, got, want, tol = 0.005) => { const ok = Math.abs(got - want) <= tol; if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + label + ': ' + got.toFixed(4) + (ok ? '' : ' (Sheet ' + want + ')')); };

// 1. The Sheet's sample job (Quote tab)
const q = priceQuote(L({ 'Site setup & load-out': 1, 'Material pickup run': 3, 'Mow, trim & blow': 6, 'Edging (existing edge)': 2, 'Mulch, bulk': 3 }), settings, { crew: 2 });
eq('sample: line sum', q.totals.sum, 393.9);
eq('sample: quote price', q.price, 395);
eq('sample: crew pool', q.pool, 103.4);
eq('sample: materials & pass-through', q.materials, 105);
eq('sample: company keeps', q.keeps, 186.6);
eq('sample: man-hours', q.manHours, 5.86);
eq('sample: time on site', q.onSite, 2.93);
eq('sample: crew pay per man-hour', q.poolPerMh, 17.64505119453925, 1e-9);
const line = (n) => q.lines.find((l) => l.name === n);
eq('sample: mulch line price', line('Mulch, bulk').price, 197.25);
eq('sample: mulch materials billed', line('Mulch, bulk').matBilled, 136.5);
eq('sample: mow line price', line('Mow, trim & blow').price, 48);
eq('sample: edging man-hours', line('Edging (existing edge)').mh, 0.06);

// 2. Crew Pay tab: Crew Lead 3 h and Trainee 3 h split $103.40
const sp = splitPool(103.4, [{ weight: 1.3, hours: 3 }, { weight: 1.0, hours: 3 }], 7.25);
eq('crew pay: lead', sp[0].pay, 58.44347826086957, 1e-9);
eq('crew pay: trainee', sp[1].pay, 44.95652173913043, 1e-9);
eq('crew pay: lead per hour', sp[0].perHour, 19.481159420289856, 1e-9);
eq('crew pay: share', sp[0].share, 0.5652173913043479, 1e-12);

// 3. Settings tab overhead
const oh = overhead(S.OVERHEAD.map(([n, c]) => ({ monthly_cost: c })), S.EQUIP.map(([n, c, l]) => ({ cost: c, life_months: l })), 100);
eq('overhead: equipment set-aside', oh.equip, 48.888888888888886, 1e-9);
eq('overhead: total', oh.total, 197.2888888888889, 1e-9);
eq('overhead: per man-hour', oh.perMh, 1.972888888888889, 1e-9);

// 4. Monthly Split tab (all zero this month)
const ms = monthlySplit({ revenue: 0, crewPay: 0, materials: 0, overhead: oh.total, keptPct: 0.25, founders: [{ share: 0.5 }, { share: 0.5 }] });
eq('monthly: profit', ms.profit, -197.2888888888889, 1e-9);
eq('monthly: payout', ms.founders[0].payout, 0);
const ms2 = monthlySplit({ revenue: 2000, crewPay: 500, materials: 300, overhead: 200, keptPct: 0.25, founders: [{ share: 0.5 }, { share: 0.5 }] });
eq('monthly: kept', ms2.kept, 250); eq('monthly: founder payout', ms2.founders[0].payout, 375);

// 5. Minimums and bagging (Aidan's rules)
const mow = priceQuote(L({ 'Site setup & load-out': 1, 'Mow, trim & blow': 3 }), settings, { crew: 1 });
eq('mowing-only: $45 minimum', mow.price, 45);
const mowBag = priceQuote(L({ 'Site setup & load-out': 1, 'Mow, trim & blow': 3 }), settings, { crew: 1, bagging: true });
eq('mowing-only + bagging: $50', mowBag.price, 50);
eq('bagging does not raise the crew pool', mowBag.pool, mow.pool, 1e-9);
const weeds = priceQuote(L({ 'Bed weeding': 1 }), settings, {});
eq('other small job: $50 minimum', weeds.price, 50);
const mixed = priceQuote(L({ 'Mow, trim & blow': 3, 'Bed weeding': 0.5 }), settings, {});
eq('mowing + weeding: $50 minimum', mixed.price, 50);
const ovr = priceQuote(L({ 'Mulch, bulk': 3 }), settings, { override: 300, bagging: true });
eq('your price replaces the calculated price', ovr.price, 300);

// 6. Report's worked examples on the Sheet's rates (pine straw 30 bales: 2.01 MH at $45, 30 x $5 x 1.3)
const ps = priceQuote(L({ 'Pine straw': 30 }), settings, {});
eq('pine straw 30 bales: line sum', ps.totals.sum, 30 * 0.067 * 45 + 30 * 5 * 1.3);
eq('pine straw 30 bales: price', ps.price, ceilTo(30 * 0.067 * 45 + 30 * 5 * 1.3, 5));
eq('ceiling at exact step stays', ceilTo(395, 5), 395); eq('ceiling float noise', ceilTo(394.99999999999, 5), 395); eq('ceiling 395.01', ceilTo(395.01, 5), 400);

console.log(fails ? `\n${fails} FAILED` : '\nAll match the Sheet.');
process.exit(fails ? 1 : 0);
