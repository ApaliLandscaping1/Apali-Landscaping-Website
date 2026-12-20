// Apali pricing math, the same formulas as the "Apali pricing and crew pay model" Sheet.
// Pure functions with no page or database code, so Team HQ works out every figure instantly as you type,
// and tests/pricing.test.mjs can check them against the Sheet.

const num = (v) => (v === '' || v == null || !isFinite(Number(v)) ? null : Number(v));
const cents = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// Sheet: CEILING(x, step). Rounded to cents first so 393.90000000001 does not jump a step.
export function ceilTo(x, step) {
  if (!(step > 0)) return x;
  return cents(Math.ceil(cents(x) / step - 1e-9) * step);
}

// One line, priced from the rate it carries (a saved quote keeps the rates it used).
// line: { qty, mh, cost, markup, disposal, labor_rate, crew_pct }
export function priceLine(line) {
  const qty = num(line.qty);
  if (qty == null) return null;
  const mh = qty * (Number(line.mh) || 0);                         // Man-hours = Qty x man-hours per unit
  const labor = mh * (Number(line.labor_rate) || 0);                // Labor $ = man-hours x category labor rate
  const pool = labor * (Number(line.crew_pct) || 0);                // Crew pool $ = labor x category crew %
  const matCost = qty * (Number(line.cost) || 0);                   // Materials cost = Qty x cost per unit
  const matBilled = matCost * (1 + (Number(line.markup) || 0));     // Materials billed = cost x (1 + markup)
  const disposal = qty * (Number(line.disposal) || 0);              // Disposal = Qty x disposal per unit
  return { qty, mh, labor, pool, matCost, matBilled, disposal, price: labor + matBilled + disposal };
}

// The whole quote.
// settings: { min_job, mowing_minimum, bagging_fee, round_to }
// opts: { crew, bagging, override }
export function priceQuote(lines, settings, opts = {}) {
  const priced = lines.map((l) => ({ line: l, r: priceLine(l) })).filter((x) => x.r);
  const t = { mh: 0, labor: 0, pool: 0, matCost: 0, matBilled: 0, disposal: 0, sum: 0 };
  for (const { r } of priced) { t.mh += r.mh; t.labor += r.labor; t.pool += r.pool; t.matCost += r.matCost; t.matBilled += r.matBilled; t.disposal += r.disposal; t.sum += r.price; }
  const used = priced.filter((x) => x.r.qty > 0);
  const work = used.filter((x) => x.line.kind !== 'trip');
  const mowingOnly = work.length > 0 && work.every((x) => x.line.kind === 'mowing');
  const minimum = Number(mowingOnly ? settings.mowing_minimum : settings.min_job) || 0;
  const override = num(opts.override);
  const step = Number(settings.round_to) || 1;
  const calculated = ceilTo(Math.max(t.sum, minimum), step);       // Sheet: CEILING(MAX(SUM(lines), minimum), round)
  const base = override != null ? override : calculated;
  const bagging = opts.bagging && override == null ? Number(settings.bagging_fee) || 0 : 0;   // on top, kept by the company
  const price = base + bagging;
  // Sheet: pool = SUM(crew pool) / SUM(labor) x (price - materials billed - disposal); the pool moves with the labor part of the price
  const pool = t.labor === 0 ? 0 : Math.max(0, (t.pool / t.labor) * (base - t.matBilled - t.disposal));
  const materials = t.matCost + t.disposal;
  const crew = Math.max(1, Number(opts.crew) || 1);
  return {
    lines: priced.map(({ line, r }) => ({ ...line, ...r })),
    hasLines: used.length > 0,
    totals: t, mowingOnly, minimum, minimumApplied: override == null && t.sum < minimum,
    calculated, override, bagging, price, pool, materials,
    keeps: price - pool - materials,
    manHours: t.mh, onSite: t.mh / crew,
    poolPerMh: t.mh ? pool / t.mh : 0,
  };
}

// Crew pay: pay = pool x (tier weight x hours) / everyone's (tier weight x hours).
// people: [{ weight, hours }]
export function splitPool(pool, people, minWage) {
  const wh = people.map((p) => { const h = num(p.hours), w = num(p.weight); return h == null || w == null ? null : w * h; });
  const total = wh.reduce((a, b) => a + (b || 0), 0);
  return people.map((p, i) => {
    if (wh[i] == null) return { ...p, weightedHours: null, share: null, pay: null, perHour: null, belowMin: false };
    const share = total ? wh[i] / total : 0;
    const pay = (Number(pool) || 0) * share;
    const h = Number(p.hours);
    const perHour = h ? pay / h : 0;
    return { ...p, weightedHours: wh[i], share, pay, perHour, belowMin: perHour < (Number(minWage) || 0) };
  });
}

// Overhead: items + equipment set-aside (cost / life in months); per man-hour over billable hours.
export function overhead(items, equipment, billableHours) {
  const equip = equipment.reduce((a, e) => a + (Number(e.life_months) ? (Number(e.cost) || 0) / Number(e.life_months) : 0), 0);
  const total = items.reduce((a, i) => a + (Number(i.monthly_cost) || 0), 0) + equip;
  return { equip, total, perMh: Number(billableHours) ? total / Number(billableHours) : 0 };
}

// Monthly split: profit = revenue - crew pay - materials - overhead; part is kept, the rest split by each founder's share.
export function monthlySplit({ revenue, crewPay, materials, overhead: oh, keptPct, founders }) {
  const profit = (Number(revenue) || 0) - (Number(crewPay) || 0) - (Number(materials) || 0) - (Number(oh) || 0);
  const kept = Math.max(0, profit) * (Number(keptPct) || 0);
  const available = Math.max(0, profit) - kept;
  return { profit, kept, available, founders: (founders || []).map((f) => ({ ...f, payout: available * (Number(f.share) || 0) })) };
}
