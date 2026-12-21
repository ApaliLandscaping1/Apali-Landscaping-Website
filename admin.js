// Apali Team HQ (apalilandscaping.com/admin). Reached only by typing the address: never link to it.
// Sign-in: each person types their own code. The admin-login edge function checks it (bcrypt hashes in
// public.team_members, lockout after 5 wrong tries) and returns a one-time token that becomes a normal
// Supabase session. Row level security (public.is_admin()) decides what the page can read and change.
// Everything from visitors and the team (names, notes, addresses) is written with textContent, never HTML.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { priceQuote, splitPool, overhead, monthlySplit } from './admin-pricing.js?v=20261220';

window.__apaliAdminStarted = true;

const SUPABASE_URL = 'https://uarusgwawweptxloavqb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MG81K0KJ-y_zMZSD24x5Dw_N-nzYNcF';
const LOGIN_URL = SUPABASE_URL + '/functions/v1/admin-login';
const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: false } });

const DAY = 86400000;
const REQ_STATUS = [['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost']];
const JOB_STATUS = [['scheduled', 'Scheduled'], ['confirmed', 'Confirmed'], ['in_progress', 'In progress'], ['done', 'Done'], ['cancelled', 'Cancelled']];
const KNOCK = [['no answer', 'No answer', 'var(--muted)'], ['declined', 'Declined', 'var(--forest)'], ['interested', 'Interested', 'var(--sage)'], ['booked', 'Booked', 'var(--moss)'], ['no soliciting', 'No soliciting', 'var(--rust)']];
const EXP_CATS = ['supplies', 'fuel and charging', 'equipment', 'repairs', 'plants and materials', 'marketing', 'other'];
const EQUIP_KINDS = ['mower', 'trimmer', 'blower', 'edger', 'hedge trimmer', 'battery', 'charger', 'trailer', 'other'];
const EQUIP_STATUS = ['ready', 'charging', 'needs repair', 'retired'];
const SOURCES = ['Website', 'Door to door', 'Referral', 'Instagram', 'Google', 'Yard sign', 'Repeat customer', 'Other'];

// ---------- small helpers ----------
const $ = (s, r = document) => r.querySelector(s);
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'style') n.setAttribute('style', v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : String(c));
  return n;
}
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const ICONS = {
  today: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
  schedule: 'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4',
  jobs: 'M8 4.5h8v3H8zM6 6H5v14h14V6h-1M8.5 12h7M8.5 16h5',
  approvals: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM8.3 12.2l2.6 2.6 5-5.2',
  fleet: 'M7 7.5h10a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 17 18.5H7A1.5 1.5 0 0 1 5.5 17V9A1.5 1.5 0 0 1 7 7.5zM10 5v2.5M14 5v2.5M12.6 10.5l-2.2 3h3.2l-2.2 3',
  crm: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  customers: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.7-3.6 3.7-6 7.5-6s6.8 2.4 7.5 6',
  doors: 'M6 20V4.5h12V20M4 20h16M14.5 12.5v.01',
  team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.6 19c.6-3.3 2.8-5 5.4-5s4.8 1.7 5.4 5M16.6 11.5a2.4 2.4 0 1 0 0-4.8M15.6 14.3c2.6-.3 4.3 1.3 4.9 4.2',
  availability: 'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4M9 15l2 2 4-4',
  expenses: 'M6.5 3.5h11v17l-2.2-1.5-1.6 1.5-1.7-1.5-1.7 1.5-1.6-1.5-2.2 1.5zM9.5 8h5M9.5 11.5h5M9.5 15h3',
  marketing: 'M4 10v4h3l6 4V6L7 10zM16.5 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11',
  services: 'M4 12.5 11.5 5H19v7.5L11.5 20zM15.5 8.5v.01',
  finance: 'M12 4v16M16 7.5c-.6-1.4-2-2-4-2-2.4 0-4 1.2-4 3s1.6 2.6 4 3 4 1.4 4 3.2-1.6 3-4 3c-2 0-3.6-.8-4.2-2.3',
  analytics: 'M4.5 19.5h15M7 16v-4M11 16V8M15 16v-6M19 16V5',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20',
  plus: 'M12 5v14M5 12h14',
  refresh: 'M19 12a7 7 0 1 1-2.1-5M19 4.5V8h-3.5',
  phone: 'M7 4.5h3l1.5 4-2 1.3a10 10 0 0 0 4.7 4.7l1.3-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6.5a2 2 0 0 1 2-2z',
  mail: 'M4.5 6.5h15v11h-15zM5 7.5l7 5.5 7-5.5',
  alert: 'M12 4.5 20.5 19h-17zM12 10v4M12 16.5v.01',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
  left: 'M14.5 6 8.5 12l6 6',
  up: 'M6 14.5 12 8.5l6 6',
  right: 'M9.5 6l6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  wrench: 'M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z',
  leaf: 'M5 19c0-8 6-13.5 14.5-14-1 8.4-6.3 14-14.5 14zM5 19l7.5-7.5',
  camera: 'M4.5 8h3l1.5-2.5h6L16.5 8h3v11h-15zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  download: 'M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
  calc: 'M6.5 3.5h11v17h-11zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14.5h.01M12 14.5h.01M15 14.5h.01M9 18h.01M12 18h3',
};
function icon(name) {
  const s = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  s.append(svgEl('path', { d: ICONS[name] || ICONS.more }));
  return s;
}
function logo(cls) { const s = svgEl('svg', { viewBox: '0 0 160 160', class: cls || '', 'aria-hidden': 'true' }); s.append(svgEl('use', { href: '#apali-mark' })); return s; }

const money = (n, cents) => (n == null || n === '' || isNaN(n)) ? '–' : (Number(n) < 0 && Math.abs(Number(n)) >= (cents ? 0.005 : 0.5) ? '-$' : '$') + Math.abs(Number(n)).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');
const fmtShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const fmtLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const fmtWhen = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtMonth = new Intl.DateTimeFormat('en-US', { month: 'short' });
const fmtMonthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const todayStr = () => iso(new Date());
const time12 = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const initials = (name) => { const p = (name || '?').trim().split(/\s+/); return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : p[0].slice(0, 2).replace(/^./, (c) => c.toUpperCase()); };
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k])[1];
const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
const dayDiff = (a, b) => Math.round((parseDay(a) - parseDay(b)) / DAY);

// ---------- state ----------
const S = {
  session: null, me: null,
  requests: [], customers: [], jobs: [], services: [], team: [], codes: new Map(), availability: [], timeOff: [],
  expenses: [], equipment: [], knocks: [], visits: [], settings: { hourly_rate: 40, mowing_minimum: 45, bagging_fee: 5, min_job: 50, round_to: 5, default_crew: 2, min_wage: 7.25, billable_hours: 100, kept_pct: 0.25 },
  rates: [], cats: [], tiers: [], ohItems: [], ohEquip: [], quotes: [], draft: null, reels: [], reelSteps: [],
  loadedAt: 0, ui: { reqFilter: 'all', reqQ: '', jobFilter: 'upcoming', jobQ: '', custQ: '', expFilter: 'approve', week: monday(new Date()), availWeek: monday(new Date()), finMonth: null, knockWho: 'all' },
};
const byId = (list, id) => list.find((x) => x.id === id);
const member = (id) => byId(S.team, id);
const customer = (id) => byId(S.customers, id);
const service = (id) => byId(S.services, id);

// ---------- toast ----------
let toastTimer;
function toast(msg) {
  document.querySelectorAll('.hq-toast').forEach((t) => t.remove());
  const t = el('div', { class: 'hq-toast', role: 'status', text: msg });
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2600);
}

// ---------- sign in ----------
function renderSignIn(msg) {
  const code = el('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '8', autocomplete: 'one-time-code', placeholder: '••••', 'aria-label': 'Your code', 'aria-describedby': 'si-msg' });
  const btn = el('button', { type: 'submit', class: 'hq-btn hq-btn-primary', disabled: true, text: 'Open Team HQ' });
  const out = el('p', { id: 'si-msg', class: 'hq-signin-msg', 'aria-live': 'polite', text: msg || '' });
  let busy = false;
  const form = el('form', { class: 'hq-signin-card', novalidate: true, autocomplete: 'off' },
    logo('hq-logo'),
    el('h1', { text: 'Team HQ' }),
    el('p', { text: 'Enter your code.' }),
    el('div', { class: 'hq-code' }, code),
    btn, out);
  code.addEventListener('input', () => {
    code.value = code.value.replace(/\D/g, '').slice(0, 8);
    btn.disabled = busy || code.value.length < 4;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || code.value.length < 4) return;
    busy = true; btn.disabled = true; out.textContent = 'Checking…';
    try {
      const res = await fetch(LOGIN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code.value }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token_hash) { out.textContent = data.error || 'That did not go through. Try again.'; code.value = ''; if (!data.locked) code.focus(); return; }
      let { error } = await db.auth.verifyOtp({ token_hash: data.token_hash, type: 'email' });
      if (error) ({ error } = await db.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' }));
      if (error) { out.textContent = 'That did not go through: ' + error.message; return; }
      out.textContent = '';
    } catch (err) {
      out.textContent = 'Could not reach the server. Check your connection and try again.';
    } finally { busy = false; btn.disabled = code.value.length < 4; }
  });
  $('#root').replaceChildren(el('main', { class: 'hq-signin' }, form));
  setTimeout(() => code.focus(), 50);
}

// ---------- data ----------
async function loadAll() {
  const since = new Date(Date.now() - 120 * DAY).toISOString();
  const q = await Promise.all([
    db.from('quote_requests').select('*').order('created_at', { ascending: false }).limit(3000),
    db.from('customers').select('*').order('name').limit(5000),
    db.from('jobs').select('*').order('scheduled_on', { ascending: true, nullsFirst: false }).limit(5000),
    db.from('services').select('*').order('sort'),
    db.from('team_members').select('id, created_at, name, title, login_email, email, phone, is_owner, active, sort, tier, profit_share').order('sort'),
    db.rpc('member_has_code'),
    db.from('availability').select('*').gte('day', iso(addDays(new Date(), -60))),
    db.from('time_off').select('*').order('start_on', { ascending: false }).limit(500),
    db.from('expenses').select('*').order('spent_on', { ascending: false }).limit(3000),
    db.from('equipment').select('*').order('name'),
    db.from('door_knocks').select('*').order('created_at', { ascending: false }).limit(5000),
    db.from('page_views').select('created_at, path, referrer_host, device, new_session').gte('created_at', since).limit(60000),
    db.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    db.from('pricing_rates').select('*').order('sort'),
    db.from('pricing_categories').select('*').order('sort'),
    db.from('crew_tiers').select('*').order('sort'),
    db.from('overhead_items').select('*').order('sort'),
    db.from('overhead_equipment').select('*').order('sort'),
    db.from('quotes').select('*').order('updated_at', { ascending: false }).limit(1000),
    db.from('reels').select('*').order('post_on', { ascending: false, nullsFirst: true }).limit(1000),
    db.from('reel_steps').select('*').order('sort').limit(20000),
  ]);
  const err = q.find((r) => r.error);
  if (err) throw err.error;
  [S.requests, S.customers, S.jobs, S.services, S.team] = q.slice(0, 5).map((r) => r.data || []);
  S.codes = new Map((q[5].data || []).map((r) => [r.id, r.has_code]));
  [S.availability, S.timeOff, S.expenses, S.equipment, S.knocks, S.visits] = q.slice(6, 12).map((r) => r.data || []);
  if (q[12].data) S.settings = q[12].data;
  [S.rates, S.cats, S.tiers, S.ohItems, S.ohEquip, S.quotes] = q.slice(13, 19).map((r) => r.data || []);
  [S.reels, S.reelSteps] = q.slice(19, 21).map((r) => r.data || []);
  S.loadedAt = Date.now();
}
const TABLES = { quote_requests: 'requests', customers: 'customers', jobs: 'jobs', services: 'services', team_members: 'team', availability: 'availability', time_off: 'timeOff', expenses: 'expenses', equipment: 'equipment', door_knocks: 'knocks', business_settings: null, pricing_rates: 'rates', pricing_categories: 'cats', crew_tiers: 'tiers', overhead_items: 'ohItems', overhead_equipment: 'ohEquip', quotes: 'quotes', reels: 'reels', reel_steps: 'reelSteps' };
async function write(table, values, id, idCol = 'id') {
  const q = id != null ? db.from(table).update(values).eq(idCol, id) : db.from(table).insert(values);
  const { data, error } = await q.select();
  if (error) throw error;
  const key = TABLES[table];
  if (key) {
    const list = S[key];
    for (const row of data || []) { const i = list.findIndex((x) => x[idCol] === row[idCol]); if (i > -1) list[i] = row; else list.unshift(row); }
  } else if (table === 'business_settings' && data && data[0]) S.settings = data[0];
  return data && data[0];
}
async function remove(table, id, idCol = 'id') {
  const { error } = await db.from(table).delete().eq(idCol, id);
  if (error) throw error;
  const key = TABLES[table];
  if (key) S[key] = S[key].filter((x) => x[idCol] !== id);
}

// ---------- routes ----------
const ROUTES = [
  { id: 'today', label: 'Today', icon: 'today', view: viewToday },
  { group: 'Operations' },
  { id: 'schedule', label: 'Schedule', icon: 'schedule', view: viewSchedule },
  { id: 'jobs', label: 'Jobs', icon: 'jobs', view: viewJobs },
  { id: 'approvals', label: 'Approvals', icon: 'approvals', view: viewApprovals, badge: () => S.expenses.filter((x) => x.status === 'pending').length + S.timeOff.filter((x) => x.status === 'pending').length },
  { id: 'fleet', label: 'Fleet', icon: 'fleet', view: viewFleet },
  { group: 'Sales' },
  { id: 'crm', label: 'Requests', icon: 'crm', view: viewCRM, badge: () => S.requests.filter((r) => r.status === 'new').length },
  { id: 'customers', label: 'Customers', icon: 'customers', view: viewCustomers },
  { id: 'doors', label: 'Door to door', icon: 'doors', view: viewDoors },
  { group: 'Team' },
  { id: 'team', label: 'Team', icon: 'team', view: viewTeam },
  { id: 'availability', label: 'Availability', icon: 'availability', view: viewAvailability },
  { id: 'expenses', label: 'Expenses', icon: 'expenses', view: viewExpenses },
  { group: 'Growth' },
  { id: 'marketing', label: 'Marketing', icon: 'marketing', view: viewMarketing },
  { group: 'Money' },
  { id: 'pricing', label: 'Pricing', icon: 'calc', view: viewPricing },
  { id: 'services', label: 'Services', icon: 'services', view: viewServices },
  { id: 'finance', label: 'Finance', icon: 'finance', view: viewFinance },
  { id: 'analytics', label: 'Analytics', icon: 'analytics', view: viewAnalytics },
];
const PHONE_TABS = ['today', 'schedule', 'crm', 'customers'];
const routeOf = (id) => ROUTES.find((r) => r.id === id);
function currentRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [id, query] = h.split('?');
  return { id: routeOf(id) ? id : (id === 'search' ? 'search' : 'today'), q: new URLSearchParams(query || '') };
}

// ---------- date range (top bar): drives the money cards on Today ----------
const RANGES = [['week', 'This week'], ['month', 'This month'], ['30', 'Last 30 days'], ['year', 'This year'], ['custom', 'Custom']];
function rangeDates(r) {
  const now = new Date(), t = todayStr();
  if (r.preset === 'week') return { from: iso(monday(now)), to: t };
  if (r.preset === '30') return { from: iso(addDays(now, -29)), to: t };
  if (r.preset === 'year') return { from: `${now.getFullYear()}-01-01`, to: t };
  if (r.preset === 'custom' && r.from && r.to) return { from: r.from <= r.to ? r.from : r.to, to: r.from <= r.to ? r.to : r.from };
  return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: t };
}
function getRange() {
  if (!S.ui.range) { try { S.ui.range = JSON.parse(localStorage.getItem('hq-range') || 'null'); } catch (e) { S.ui.range = null; } }
  return S.ui.range || { preset: 'month' };
}
function setRange(r) { S.ui.range = r; try { localStorage.setItem('hq-range', JSON.stringify(r)); } catch (e) {} }
function rangeLabel() {
  const { from, to } = rangeDates(getRange());
  const f = parseDay(from), t = parseDay(to), y = (d) => d.getFullYear();
  const fmt = (d, withYear) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: withYear ? 'numeric' : undefined });
  return `${fmt(f, y(f) !== y(t))} – ${fmt(t, true)}`;
}
function dateRangeButton() {
  const lab = el('span', { id: 'hq-range-label', text: rangeLabel() });
  const b = el('button', { type: 'button', class: 'hq-date', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, icon('schedule'), lab);
  const wrap = el('div', { class: 'hq-menu' }, b);
  const close = () => { const p = $('.hq-date-pop', wrap); if (p) p.remove(); b.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside); };
  const outside = (e) => { if (!wrap.contains(e.target)) close(); };
  b.addEventListener('click', () => {
    if ($('.hq-date-pop', wrap)) { close(); return; }
    const r = getRange(), d = rangeDates(r);
    const from = el('input', { type: 'date', value: d.from, 'aria-label': 'From' }), to = el('input', { type: 'date', value: d.to, 'aria-label': 'To' });
    const apply = (nr) => { setRange(nr); lab.textContent = rangeLabel(); close(); render(); };
    const pop = el('div', { class: 'hq-date-pop hq-sk', role: 'dialog', 'aria-label': 'Date range' },
      el('div', { class: 'hq-chips' }, ...RANGES.filter((x) => x[0] !== 'custom').map(([k, l]) => el('button', { type: 'button', class: 'hq-chip', 'aria-pressed': String(r.preset === k), text: l, onclick: () => apply({ preset: k }) }))),
      el('div', { class: 'two' }, el('label', {}, 'From', from), el('label', {}, 'To', to)),
      el('div', { class: 'hq-formbar' }, btn('Use these dates', () => apply({ preset: 'custom', from: from.value, to: to.value }), 'hq-btn-primary hq-btn-sm')));
    wrap.append(pop); b.setAttribute('aria-expanded', 'true');
    setTimeout(() => document.addEventListener('click', outside), 0);
  });
  return wrap;
}

// a hand-drawn scroll bar for the sidebar menu: a pencil track and a lichen thumb you can drag
function sidebarScroll(navs) {
  const thumb = el('span', { class: 'hq-sthumb' });
  const bar = el('span', { class: 'hq-sbar', 'aria-hidden': 'true' }, thumb);
  const wrap = el('div', { class: 'hq-scrollwrap' }, bar, navs);
  const sync = () => {
    const { scrollHeight: sh, clientHeight: ch, scrollTop: st } = navs;
    const can = sh > ch + 2;
    wrap.classList.toggle('can', can); wrap.classList.toggle('more', can && st + ch < sh - 4);
    if (!can) return;
    const track = bar.clientHeight, h = Math.max(36, track * (ch / sh));
    thumb.style.height = h + 'px';
    thumb.style.transform = `translateY(${((st / (sh - ch)) * (track - h)).toFixed(1)}px)`;
  };
  navs.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  let drag = null;
  bar.addEventListener('pointerdown', (e) => {
    const r = bar.getBoundingClientRect(), h = thumb.offsetHeight;
    const toScroll = (y) => { navs.scrollTop = ((y - r.top - h / 2) / (r.height - h)) * (navs.scrollHeight - navs.clientHeight); };
    toScroll(e.clientY); drag = toScroll; bar.classList.add('drag'); bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', (e) => { if (drag) drag(e.clientY); });
  const end = () => { drag = null; bar.classList.remove('drag'); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  requestAnimationFrame(sync); setTimeout(sync, 300);
  return wrap;
}

// ---------- shell ----------
function buildShell() {
  const side = el('nav', { class: 'hq-side', 'aria-label': 'Team HQ' },
    el('a', { href: '#/today', class: 'hq-brand' }, logo(), el('div', {}, el('b', { text: 'Apali' }), el('span', { text: 'Team HQ' }))));
  const navs = el('div', { class: 'hq-navs' });
  for (const r of ROUTES) {
    if (r.group) { navs.append(el('p', { class: 'hq-group', text: r.group })); continue; }
    navs.append(el('a', { href: '#/' + r.id, class: 'hq-nav', 'data-route': r.id }, icon(r.icon), el('span', { text: r.label }), el('span', { class: 'hq-badge', hidden: true })));
  }
  side.append(sidebarScroll(navs));
  side.append(el('div', { class: 'hq-me' }, el('span', { class: 'hq-av-dot', text: initials(S.me && S.me.name) }), el('span', { text: (S.me && S.me.name) || '' }), el('button', { type: 'button', text: 'Sign out', onclick: signOut })));

  const search = el('input', { type: 'search', placeholder: 'Search customers, jobs, requests…', 'aria-label': 'Search' });
  search.addEventListener('input', () => { const v = search.value.trim(); if (v) location.hash = '#/search?q=' + encodeURIComponent(v); });
  const top = el('header', { class: 'hq-top' },
    el('label', { class: 'hq-search' }, icon('search'), search),
    el('span', { class: 'hq-live' }, el('i'), el('span', { id: 'hq-updated', text: 'Live' })),
    el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Refresh', onclick: refresh }, icon('refresh')),
    dateRangeButton(),
    newMenu(),
    el('span', { class: 'hq-me-dot', title: (S.me && S.me.name) || '', text: initials(S.me && S.me.name) }));
  const mtop = el('header', { class: 'hq-mtop' }, logo('hq-logo'), el('b', { id: 'hq-mtitle', text: 'Team HQ' }), dateRangeButton(), newMenu());

  const bottom = el('nav', { class: 'hq-bottom lg', 'data-tone': 'rust', 'aria-label': 'Team HQ' }, el('span', { class: 'ind', 'aria-hidden': 'true' }));
  for (const id of PHONE_TABS) { const r = routeOf(id); bottom.append(el('a', { href: '#/' + id, 'data-route': id }, icon(r.icon), el('span', { text: r.id === 'crm' ? 'Requests' : r.label }))); }
  bottom.append(el('a', { href: '#more', 'data-route': 'more', onclick: (e) => { e.preventDefault(); openMore(); } }, icon('more'), el('span', { text: 'More' })));

  $('#root').replaceChildren(el('div', { class: 'hq-app' }, side, el('div', { class: 'hq-main' }, top, mtop, el('main', { class: 'hq-page', id: 'page', tabindex: '-1' }))), bottom);
}
function newMenu() {
  const wrap = el('div', { class: 'hq-menu' });
  const btn = el('button', { type: 'button', class: 'hq-btn hq-btn-primary hq-plus', 'aria-label': 'Create something new', 'aria-haspopup': 'true', 'aria-expanded': 'false' }, icon('plus'));
  const close = () => { const l = $('.hq-menu-list', wrap); if (l) l.remove(); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if ($('.hq-menu-list', wrap)) { close(); return; }
    const item = (t, ico, fn) => el('button', { type: 'button', role: 'menuitem', onclick: () => { close(); fn(); } }, icon(ico), t);
    wrap.append(el('div', { class: 'hq-menu-list', role: 'menu' },
      item('New request', 'crm', () => requestForm()), item('New quote', 'calc', () => { S.draft = null; openQuote({}); }), item('New job', 'jobs', () => jobForm()),
      el('hr'), item('New customer', 'customers', () => customerForm()), item('Log a door', 'doors', () => knockForm()), item('Add expense', 'expenses', () => expenseForm())));
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(() => document.addEventListener('click', close, { once: true }), 0);
  });
  wrap.append(btn);
  return wrap;
}
function openMore() {
  const sheet = el('div', { class: 'hq-more-sheet', role: 'dialog', 'aria-label': 'All sections' });
  const shade = el('div', { class: 'hq-more', onclick: (e) => { if (e.target === shade) shade.remove(); } }, sheet);
  let grid = null;
  for (const r of ROUTES) {
    if (r.group) { sheet.append(el('p', { class: 'hq-group', text: r.group })); grid = el('div', { class: 'hq-more-grid' }); sheet.append(grid); continue; }
    (grid || sheet).append(el('a', { href: '#/' + r.id, class: 'hq-nav', onclick: () => shade.remove() }, icon(r.icon), el('span', { text: r.label })));
  }
  sheet.append(el('div', { class: 'hq-formbar' }, el('button', { type: 'button', class: 'hq-btn', text: 'Sign out', onclick: signOut })));
  document.body.append(shade);
}
function updateChrome(id) {
  document.querySelectorAll('[data-route]').forEach((a) => {
    const on = a.getAttribute('data-route') === id || (a.getAttribute('data-route') === 'more' && !PHONE_TABS.includes(id) && id !== 'search');
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  for (const r of ROUTES) {
    if (!r.badge) continue;
    const n = r.badge();
    document.querySelectorAll(`.hq-side [data-route="${r.id}"] .hq-badge`).forEach((b) => { b.hidden = !n; b.textContent = String(n); });
  }
  const r = routeOf(id);
  const t = $('#hq-mtitle'); if (t) t.textContent = r ? r.label : 'Search';
  document.title = (r ? r.label : 'Search') + ' | Apali Team HQ';
  const u = $('#hq-updated'); if (u) u.textContent = 'Updated ' + new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(S.loadedAt));
  // the glass lens on the phone bar
  const bar = $('.hq-bottom'), ind = bar && $('.ind', bar), cur = bar && $('a[aria-current]', bar);
  if (ind && cur) {
    ind.style.setProperty('--x', cur.offsetLeft + 'px'); ind.style.setProperty('--w', cur.offsetWidth + 'px');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { bar.classList.add('lift'); setTimeout(() => bar.classList.remove('lift'), 480); }
  }
}
function render() {
  const { id, q } = currentRoute();
  const page = $('#page');
  if (!page) return;
  document.querySelectorAll('.hq-more').forEach((m) => m.remove());
  const r = routeOf(id);
  page.replaceChildren(...[].concat(id === 'search' ? viewSearch(q.get('q') || '') : r.view(q)).filter(Boolean));
  updateChrome(id);
}
async function refresh() {
  try { await loadAll(); render(); toast('Up to date'); } catch (e) { toast('Could not refresh: ' + e.message); }
}
async function signOut() { await db.auth.signOut(); location.replace(location.pathname); }

// ---------- building blocks ----------
function head(eyebrow, title, sub, ...actions) {
  return el('div', { class: 'hq-head' },
    el('div', {}, el('p', { class: 'hq-eyebrow', text: eyebrow }), el('h1', { text: title }), sub ? el('p', { class: 'hq-sub', text: sub }) : null),
    actions.length ? el('div', { class: 'hq-actions' }, ...actions) : null);
}
const btn = (text, onclick, kind = '', ico) => el('button', { type: 'button', class: 'hq-btn ' + kind, onclick }, ico ? icon(ico) : null, text);
function kpis(...items) {
  return el('div', { class: 'hq-kpis' }, ...items.map(([l, v, n, attn]) => el('div', { class: 'hq-card hq-kpi' + (attn ? ' attn' : '') }, el('p', { class: 'l', text: l }), el('p', { class: 'v' + (/^[^$\d\-–]/.test(String(v)) && String(v).length > 8 ? ' txt' : ''), text: String(v) }), n ? el('p', { class: 'n', text: n }) : null)));
}
function card(eyebrow, title, right, ...body) {
  return el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('div', {}, eyebrow ? el('span', { class: 'hq-eyebrow', text: eyebrow }) : null, el('h2', { text: title })), right || null), ...body);
}
const tag = (k, text) => el('span', { class: 'hq-tag ' + String(k).replace(/\s+/g, '-'), text: text || cap(k) });
function crewDots(ids) { return el('span', { class: 'hq-crew' }, ...(ids || []).map((id) => { const m = member(id); return m ? el('span', { class: 'hq-av-dot', title: m.name, text: initials(m.name) }) : null; })); }
function chips(options, current, onPick) {
  return el('div', { class: 'hq-chips', role: 'group' }, ...options.map(([k, l, dot]) => el('button', { type: 'button', class: 'hq-chip', 'aria-pressed': String(current === k), onclick: () => onPick(k) }, dot ? el('i', { style: 'background:' + dot }) : null, l)));
}
function searchBox(value, placeholder, onInput) {
  const i = el('input', { type: 'search', placeholder, 'aria-label': placeholder, value });
  i.addEventListener('input', () => onInput(i.value.trim()));
  return el('label', { class: 'hq-search' }, icon('search'), i);
}
function barList(items, total, empty, rust) {
  if (!total) return el('p', { class: 'hq-empty', text: empty || 'Nothing yet.' });
  const max = Math.max(1, ...items.map((i) => i[1]));
  return el('ul', { class: 'hq-bars' }, ...items.map(([l, n, right]) => el('li', {}, el('span', { text: l }), el('span', { class: 'hq-note', text: right || (n + ' · ' + pct(n, total)) }), el('span', { class: 'bt', 'aria-hidden': 'true' }, el('span', { class: 'bf' + (rust ? ' rust' : ''), style: `transform:scaleX(${(n / max).toFixed(3)})` })))));
}
function barChart(data, opts = {}) {
  const W = 600, H = 190, P = 34, keys = opts.keys || ['n'];
  const max = Math.max(opts.min || 4, ...data.flatMap((d) => keys.map((k) => d[k] || 0)));
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H + 26}`, role: 'img', 'aria-label': opts.label || '' });
  [0, 0.5, 1].forEach((f) => {
    const y = H - f * (H - 14);
    s.append(svgEl('line', { x1: P, x2: W, y1: y, y2: y, class: 'gl' }));
    const t = svgEl('text', { x: P - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }); t.textContent = opts.money ? money(f * max) : String(Math.round(f * max)); s.append(t);
  });
  const bw = (W - P) / data.length;
  data.forEach((d, i) => {
    keys.forEach((k, j) => {
      const h = ((d[k] || 0) / max) * (H - 14), w = (bw * 0.64) / keys.length, x = P + i * bw + bw * 0.18 + j * w;
      const r = svgEl('rect', { x, y: H - h, width: w, height: Math.max(h, d[k] ? 2 : 0), rx: 3, class: j ? 'bar2' : 'bar' });
      const t = svgEl('title'); t.textContent = `${d.label}: ${opts.money ? money(d[k] || 0) : d[k] || 0}`; r.append(t); s.append(r);
    });
    if (data.length <= 12 || i % 2 === 1 || i === data.length - 1) { const t = svgEl('text', { x: P + i * bw + bw / 2, y: H + 18, 'text-anchor': 'middle', class: 'ax' }); t.textContent = d.label; s.append(t); }
  });
  return el('div', { class: 'hq-chart' }, s);
}
function lineChart(data) {
  const W = 600, H = 190, P = 30, max = Math.max(4, ...data.map((d) => d.n));
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H + 26}`, role: 'img', 'aria-label': data.map((d) => `${d.label} ${d.n}`).join(', ') });
  const x = (i) => P + (i / Math.max(1, data.length - 1)) * (W - P - 6), y = (n) => H - (n / max) * (H - 14);
  [0, 0.5, 1].forEach((f) => { const yy = H - f * (H - 14); s.append(svgEl('line', { x1: P, x2: W, y1: yy, y2: yy, class: 'gl' })); const t = svgEl('text', { x: P - 6, y: yy + 4, 'text-anchor': 'end', class: 'ax' }); t.textContent = String(Math.round(f * max)); s.append(t); });
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.n).toFixed(1)}`);
  s.append(svgEl('path', { d: `M${x(0)},${H} L${pts.join(' L')} L${x(data.length - 1)},${H} Z`, class: 'area' }));
  s.append(svgEl('path', { d: `M${pts.join(' L')}`, class: 'line' }));
  [0, Math.floor(data.length / 2), data.length - 1].forEach((i) => { const t = svgEl('text', { x: x(i), y: H + 18, 'text-anchor': i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle', class: 'ax' }); t.textContent = data[i].label; s.append(t); });
  return el('div', { class: 'hq-chart' }, s);
}
function table(headers, rows, empty) {
  if (!rows.length) return el('p', { class: 'hq-empty', text: empty || 'Nothing here yet.' });
  return el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table' },
    el('thead', {}, el('tr', {}, ...headers.map((h) => el('th', { class: /^(Price|Quote|Amount|Total|Spent|Revenue|\$)/.test(h) ? 'num' : null, text: h })))),
    el('tbody', {}, ...rows.map((tr) => { [...tr.children].forEach((td, i) => { if (headers[i]) td.setAttribute('data-label', headers[i]); }); return tr; }))));
}

// ---------- drawer and forms ----------
let lastFocus = null;
function drawer(title, body, eyebrow) {
  closeDrawer();
  lastFocus = document.activeElement;
  const x = el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Close', onclick: closeDrawer }, icon('close'));
  const panel = el('div', { class: 'hq-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'hq-panel-h' }, el('div', {}, eyebrow ? el('p', { class: 'hq-eyebrow', text: eyebrow }) : null, el('h2', { text: title })), x), body);
  const shade = el('div', { class: 'hq-drawer', onclick: (e) => { if (e.target === shade) closeDrawer(); } }, el('div', { class: 'hq-pwrap', onclick: (e) => e.stopPropagation() }, panel));
  shade.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
  document.body.append(shade);
  setTimeout(() => { const f = panel.querySelector('input:not([type=hidden]), select, textarea, button.hq-btn'); (f || x).focus(); }, 40);
}
function closeDrawer() { document.querySelectorAll('.hq-drawer').forEach((d) => d.remove()); if (lastFocus && lastFocus.focus) lastFocus.focus(); lastFocus = null; }

// fields: {name, label, type, options:[[v,l]], value, required, col, placeholder, step, min}
function form(fields, { submit = 'Save', onSave, onDelete, deleteLabel = 'Delete' }) {
  const f = el('form', { class: 'hq-form', novalidate: true });
  const inputs = {};
  let row = null;
  for (const fd of fields) {
    if (fd.type === 'note') { f.append(el('p', { class: 'hq-note', text: fd.text })); continue; }
    const id = 'f-' + fd.name;
    let input;
    if (fd.type === 'select') {
      input = el('select', { id }, ...(fd.options || []).map(([v, l]) => el('option', { value: v ?? '', text: l, selected: String(fd.value ?? '') === String(v ?? '') })));
    } else if (fd.type === 'textarea') {
      input = el('textarea', { id, placeholder: fd.placeholder || null, maxlength: fd.max || null }); input.value = fd.value || '';
    } else if (fd.type === 'checks') {
      input = el('div', { class: 'hq-checks', id, role: 'group', 'aria-label': fd.label }, ...(fd.options || []).map(([v, l]) => el('label', {}, el('input', { type: 'checkbox', value: v, checked: (fd.value || []).includes(v) }), l)));
    } else if (fd.type === 'checkbox') {
      input = el('div', { class: 'hq-checks' }, el('label', {}, el('input', { type: 'checkbox', id, checked: !!fd.value }), fd.text || fd.label));
    } else {
      const t = fd.type === 'money' ? 'number' : (fd.type || 'text');
      input = el('input', { id, type: t, placeholder: fd.placeholder || null, step: fd.type === 'money' ? '0.01' : fd.step || null, min: fd.min ?? (fd.type === 'money' ? '0' : null), inputmode: fd.type === 'money' ? 'decimal' : null, autocomplete: fd.autocomplete || 'off', accept: fd.accept || null });
      if (t !== 'file') input.value = fd.value ?? '';
    }
    inputs[fd.name] = { fd, input };
    const wrap = el('div', { class: 'hq-field' }, fd.type === 'checkbox' ? null : el('label', { for: fd.type === 'checks' ? null : id, text: fd.label }), input);
    if (fd.col) { if (!row) { row = el('div', { class: 'hq-2col' }); f.append(row); } row.append(wrap); if (row.children.length === 2) row = null; }
    else { row = null; f.append(wrap); }
  }
  const err = el('span', { class: 'hq-err', 'aria-live': 'polite' });
  const save = el('button', { type: 'submit', class: 'hq-btn hq-btn-primary', text: submit });
  const bar = el('div', { class: 'hq-formbar' }, save, el('button', { type: 'button', class: 'hq-btn hq-btn-quiet', text: 'Cancel', onclick: closeDrawer }));
  if (onDelete) bar.append(el('button', { type: 'button', class: 'hq-link', style: 'margin-left:auto', text: deleteLabel, onclick: async () => {
    if (!confirm(deleteLabel + '? This cannot be undone.')) return;
    try { await onDelete(); closeDrawer(); render(); toast('Deleted'); } catch (e) { err.textContent = e.message; }
  } }));
  bar.append(err);
  f.append(bar);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = {};
    for (const [name, { fd, input }] of Object.entries(inputs)) {
      if (fd.type === 'checks') v[name] = [...input.querySelectorAll('input:checked')].map((c) => c.value);
      else if (fd.type === 'checkbox') v[name] = input.querySelector('input').checked;
      else if (fd.type === 'file') v[name] = input.files && input.files[0];
      else {
        let val = input.value.trim();
        if (fd.type === 'money' || fd.type === 'number') val = val === '' ? null : Number(val);
        else if (val === '') val = null;
        v[name] = val;
      }
      if (fd.required && (v[name] == null || v[name] === '' || (Array.isArray(v[name]) && !v[name].length))) { err.textContent = 'Add ' + fd.label.toLowerCase() + '.'; input.focus && input.focus(); return; }
    }
    save.disabled = true; err.textContent = '';
    try { await onSave(v); closeDrawer(); render(); } catch (ex) { err.textContent = ex.message || 'That did not save.'; } finally { save.disabled = false; }
  });
  return f;
}
const opts = (list, blank) => (blank ? [['', blank]] : []).concat(list);
const teamOpts = () => S.team.filter((m) => m.active).map((m) => [m.id, m.name]);
const customerOpts = () => opts(S.customers.map((c) => [c.id, c.name]), 'No customer yet');
const serviceOpts = (blank = 'Choose a service') => opts(S.services.filter((s) => s.active).map((s) => [s.id, s.name]), blank);

// ---------- forms per record ----------
function jobForm(job = {}, prefill = {}) {
  const j = { ...prefill, ...job };
  drawer(job.id ? 'Edit job' : 'New job', el('div', {}, job.id ? el('div', { class: 'hq-formbar', style: 'padding:0 0 18px' },
    btn(quoteFor('job', job.id) ? 'Open quote' : 'Price this job', () => { closeDrawer(); openQuote({ job_id: job.id }); }, '', 'calc'),
    btn('Crew pay', () => { closeDrawer(); location.hash = '#/pricing?tab=crew&job=' + job.id; }, '', 'team')) : null, form([
    { name: 'title', label: 'What is the job', required: true, value: j.title, placeholder: 'e.g. Front bed refresh' },
    { name: 'customer_id', label: 'Customer', type: 'select', options: customerOpts(), value: j.customer_id, col: 1 },
    { name: 'service_id', label: 'Service', type: 'select', options: serviceOpts('Other'), value: j.service_id, col: 1 },
    { name: 'scheduled_on', label: 'Day', type: 'date', value: j.scheduled_on, col: 1 },
    { name: 'status', label: 'Status', type: 'select', options: JOB_STATUS, value: j.status || 'scheduled', col: 1 },
    { name: 'start_time', label: 'Starts', type: 'time', value: j.start_time && j.start_time.slice(0, 5), col: 1 },
    { name: 'end_time', label: 'Ends', type: 'time', value: j.end_time && j.end_time.slice(0, 5), col: 1 },
    { name: 'price', label: 'Price', type: 'money', value: j.price, col: 1 },
    { name: 'paid', label: 'Paid', type: 'checkbox', text: 'Paid', value: j.paid, col: 1 },
    { name: 'crew', label: 'Crew', type: 'checks', options: teamOpts(), value: j.crew || [] },
    { name: 'address', label: 'Address', value: j.address || (j.customer_id && customer(j.customer_id) && customer(j.customer_id).address) || '' },
    { name: 'notes', label: 'Notes', type: 'textarea', value: j.notes },
  ], {
    submit: job.id ? 'Save job' : 'Add job',
    onSave: async (v) => { if (prefill.request_id && !job.id) v.request_id = prefill.request_id; await write('jobs', v, job.id); toast(job.id ? 'Job saved' : 'Job added'); },
    onDelete: job.id ? () => remove('jobs', job.id) : null, deleteLabel: 'Delete job',
  })), job.id ? 'Operations' : 'New');
}
function customerForm(c = {}, after) {
  drawer(c.id ? 'Edit customer' : 'New customer', form([
    { name: 'name', label: 'Name', required: true, value: c.name, autocomplete: 'name' },
    { name: 'phone', label: 'Phone', type: 'tel', value: c.phone, col: 1 },
    { name: 'email', label: 'Email', type: 'email', value: c.email, col: 1 },
    { name: 'address', label: 'Address', value: c.address },
    { name: 'source', label: 'How they found us', type: 'select', options: opts(SOURCES.map((s) => [s, s]), 'Not sure'), value: c.source },
    { name: 'notes', label: 'Notes', type: 'textarea', value: c.notes, placeholder: 'Gate code, dog in the yard, likes the edges crisp…' },
  ], {
    submit: c.id ? 'Save customer' : 'Add customer',
    onSave: async (v) => { const row = await write('customers', v, c.id); toast(c.id ? 'Customer saved' : 'Customer added'); if (after) after(row); },
    onDelete: c.id ? () => remove('customers', c.id) : null, deleteLabel: 'Delete customer',
  }), 'Sales');
}
function requestForm(r = {}) {
  drawer(r.id ? r.name : 'New lead', el('div', {},
    r.id ? el('dl', { class: 'hq-dl' },
      el('dt', { text: 'Received' }), el('dd', { text: fmtWhen.format(new Date(r.created_at)) }),
      el('dt', { text: 'Contact' }), el('dd', {}, r.phone ? el('a', { href: 'tel:' + r.phone, class: 'hq-link', text: r.phone }) : null, r.phone && r.email ? ' · ' : null, r.email ? el('a', { href: 'mailto:' + r.email, class: 'hq-link', text: r.email }) : null),
      el('dt', { text: 'Alerts' }), el('dd', { text: (r.text_sent ? 'Text sent' : 'No text') + ', ' + (r.email_sent ? 'email sent' : 'no email') }),
      r.customer_id ? el('dt', { text: 'Customer' }) : null, r.customer_id ? el('dd', {}, el('a', { href: '#/customers?id=' + r.customer_id, class: 'hq-link', onclick: closeDrawer, text: (customer(r.customer_id) || {}).name || 'Open' })) : null) : null,
    r.id ? el('div', { class: 'hq-formbar', style: 'padding:0 0 18px' },
      btn(r.customer_id ? 'Book a job' : 'Make customer and book a job', () => convertRequest(r), 'hq-btn-primary', 'plus'),
      btn(quoteFor('request', r.id) ? 'Open quote' : 'Price this job', () => { closeDrawer(); openQuote({ request_id: r.id }); }, '', 'calc'),
      btn('Delete', async () => { if (await deleteRequest(r)) closeDrawer(); }, 'hq-btn-quiet hq-del-btn', 'trash')) : null,
    form([
      { name: 'name', label: 'Name', required: true, value: r.name },
      { name: 'phone', label: 'Phone', type: 'tel', value: r.phone, col: 1 },
      { name: 'email', label: 'Email', type: 'email', value: r.email, col: 1 },
      { name: 'service', label: 'Interested in', type: 'select', options: S.services.map((s) => [s.name, s.name]).concat([['Something else', 'Something else']]), value: r.service, col: 1 },
      { name: 'source', label: 'Source', type: 'select', options: SOURCES.map((s) => [s, s]), value: r.source || 'Door to door', col: 1 },
      { name: 'status', label: 'Status', type: 'select', options: REQ_STATUS, value: r.status || 'new', col: 1 },
      { name: 'quote_amount', label: 'Quote', type: 'money', value: r.quote_amount, col: 1 },
      { name: 'next_action', label: 'Next step', value: r.next_action, placeholder: 'e.g. Call back, send quote, walk the yard', col: 1 },
      { name: 'next_action_at', label: 'When', type: 'datetime-local', value: r.next_action_at ? toLocalInput(r.next_action_at) : '', col: 1 },
      { name: 'address', label: 'Address', value: r.address },
      { name: 'notes', label: 'Notes', type: 'textarea', value: r.notes },
    ], {
      submit: r.id ? 'Save' : 'Add lead',
      onSave: async (v) => {
        if (v.next_action_at) v.next_action_at = new Date(v.next_action_at).toISOString();
        if (r.id) v.updated_at = new Date().toISOString();
        if (!r.id && !v.phone && !v.email && v.source === 'Website') v.source = 'Other';
        await write('quote_requests', v, r.id); toast(r.id ? 'Saved' : 'Lead added');
      },
      onDelete: r.id ? () => remove('quote_requests', r.id) : null, deleteLabel: 'Delete request',
    })), r.id ? 'Request · ' + label(REQ_STATUS, r.status) : 'Sales');
}
const toLocalInput = (s) => { const d = new Date(s); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
async function convertRequest(r) {
  let cid = r.customer_id;
  try {
    if (!cid) {
      const c = await write('customers', { name: r.name, phone: r.phone, email: r.email, address: r.address, source: r.source || 'Website', notes: r.notes });
      cid = c.id;
      await write('quote_requests', { customer_id: cid, updated_at: new Date().toISOString() }, r.id);
    }
    const svc = S.services.find((s) => s.name === r.service);
    jobForm({}, { customer_id: cid, service_id: svc && svc.id, title: r.service + ' for ' + r.name, price: r.quote_amount, address: r.address, request_id: r.id });
  } catch (e) { toast('Could not convert: ' + e.message); }
}
function knockForm() {
  drawer('Log a door', form([
    { name: 'address', label: 'Address', required: true, placeholder: '123 Oak St' },
    { name: 'result', label: 'What happened', type: 'select', options: KNOCK.map(([k, l]) => [k, l]), value: 'no answer', col: 1 },
    { name: 'member_id', label: 'Who knocked', type: 'select', options: teamOpts(), value: S.me && S.me.id, col: 1 },
    { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Wants a quote for fall cleanup, call after 5' },
  ], { submit: 'Log door', onSave: async (v) => { await write('door_knocks', v); toast('Door logged'); } }), 'Door to door');
}
function expenseForm(x = {}) {
  drawer(x.id ? 'Edit expense' : 'Add expense', form([
    { name: 'vendor', label: 'Where', required: true, value: x.vendor, placeholder: 'e.g. Home Depot' },
    { name: 'amount', label: 'Amount', type: 'money', required: true, value: x.amount, col: 1 },
    { name: 'spent_on', label: 'Date', type: 'date', value: x.spent_on || todayStr(), col: 1 },
    { name: 'category', label: 'Category', type: 'select', options: EXP_CATS.map((c) => [c, cap(c)]), value: x.category || 'supplies', col: 1 },
    { name: 'member_id', label: 'Who paid', type: 'select', options: teamOpts(), value: x.member_id || (S.me && S.me.id), col: 1 },
    { name: 'reimburse', label: 'Pay back', type: 'checkbox', text: 'Pay this person back', value: x.id ? x.reimburse : true },
    { name: 'receipt', label: 'Receipt photo', type: 'file', accept: 'image/*,application/pdf' },
    { name: 'notes', label: 'Notes', type: 'textarea', value: x.notes },
  ], {
    submit: x.id ? 'Save expense' : 'Add expense',
    onSave: async (v) => {
      const file = v.receipt; delete v.receipt;
      if (file) {
        const path = `${new Date().getFullYear()}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]+/g, '-').slice(-60)}`;
        const { error } = await db.storage.from('receipts').upload(path, file, { contentType: file.type });
        if (error) throw error;
        v.receipt_path = path;
      }
      await write('expenses', v, x.id); toast(x.id ? 'Expense saved' : 'Expense added');
    },
    onDelete: x.id ? () => remove('expenses', x.id) : null, deleteLabel: 'Delete expense',
  }), 'Team');
}
async function openReceipt(path) {
  const { data, error } = await db.storage.from('receipts').createSignedUrl(path, 300);
  if (error) { toast('Could not open the receipt'); return; }
  window.open(data.signedUrl, '_blank', 'noopener');
}
function equipmentForm(e = {}) {
  drawer(e.id ? e.name : 'Add equipment', form([
    { name: 'name', label: 'Name', required: true, value: e.name, placeholder: 'e.g. EGO 21" mower' },
    { name: 'kind', label: 'Type', type: 'select', options: EQUIP_KINDS.map((k) => [k, cap(k)]), value: e.kind || 'mower', col: 1 },
    { name: 'status', label: 'Status', type: 'select', options: EQUIP_STATUS.map((k) => [k, cap(k)]), value: e.status || 'ready', col: 1 },
    { name: 'model', label: 'Model', value: e.model, col: 1 },
    { name: 'last_service_on', label: 'Last serviced', type: 'date', value: e.last_service_on, col: 1 },
    { name: 'notes', label: 'Notes', type: 'textarea', value: e.notes },
  ], { submit: e.id ? 'Save' : 'Add', onSave: async (v) => { await write('equipment', v, e.id); toast('Saved'); }, onDelete: e.id ? () => remove('equipment', e.id) : null }), 'Fleet');
}
function memberForm(m = {}) {
  const hasCode = S.codes.get(m.id);
  const codeBox = m.id ? el('div', { class: 'hq-card', style: 'margin-bottom:18px' },
    el('p', { class: 'hq-eyebrow', text: 'Sign-in code' }),
    el('p', { class: 'hq-note', style: 'margin:4px 0 12px', text: hasCode ? 'Has a code. Set a new one to replace it.' : 'No code yet, so they cannot sign in.' }),
    (() => {
      const i = el('input', { type: 'password', inputmode: 'numeric', maxlength: '8', placeholder: '4 to 8 digits', 'aria-label': 'New code for ' + m.name, style: 'flex:1;min-width:0;padding:10px 12px;border:1.5px solid var(--hair2);border-radius:var(--cut-s);background:var(--card)' });
      const out = el('span', { class: 'hq-note', 'aria-live': 'polite' });
      return el('div', {}, el('div', { style: 'display:flex;gap:8px' }, i, btn('Set code', async () => {
        const { error } = await db.rpc('set_member_code', { p_member: m.id, p_code: i.value.trim() });
        if (error) { out.textContent = error.message; return; }
        S.codes.set(m.id, true); i.value = ''; out.textContent = 'Code saved. Tell them in person, not by text.';
      }, 'hq-btn-primary')), out, !m.is_owner && hasCode ? el('button', { type: 'button', class: 'hq-link', style: 'margin-top:8px', text: 'Remove their code', onclick: async () => {
        const { error } = await db.rpc('set_member_code', { p_member: m.id, p_code: '' });
        if (error) { out.textContent = error.message; return; }
        S.codes.set(m.id, false); out.textContent = 'Code removed.';
      } }) : null);
    })()) : null;
  drawer(m.id ? m.name : 'Add a team member', el('div', {}, codeBox, form([
    { name: 'name', label: 'Name', required: true, value: m.name },
    { name: 'title', label: 'Role', value: m.title, placeholder: 'e.g. Crew' },
    { name: 'phone', label: 'Phone', type: 'tel', value: m.phone, col: 1 },
    { name: 'email', label: 'Email', type: 'email', value: m.email, col: 1 },
    { name: 'tier', label: 'Crew pay tier', type: 'select', options: S.tiers.map((t) => [t.name, `${t.name} (${Number(t.weight).toFixed(2)})`]), value: m.tier || (S.tiers[0] && S.tiers[0].name), col: 1 },
    { name: 'profit_share', label: 'Share of monthly profit (%)', type: 'number', step: '1', min: '0', value: m.id ? Math.round((Number(m.profit_share) || 0) * 10000) / 100 : 0, col: 1 },
    m.is_owner ? { type: 'note', text: 'The owner is always active.' } : { name: 'active', label: 'Active', type: 'checkbox', text: 'Active on the team (can sign in)', value: m.id ? m.active : true },
  ], {
    submit: m.id ? 'Save' : 'Add',
    onSave: async (v) => {
      if (m.is_owner) delete v.active;
      v.profit_share = Math.min(1, Math.max(0, (Number(v.profit_share) || 0) / 100));
      if (!m.id) v.login_email = (v.name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'crew') + '.' + Math.random().toString(36).slice(2, 6) + '@team.apalilandscaping.com';
      const row = await write('team_members', v, m.id);
      toast(m.id ? 'Saved' : 'Added. Set their code next.');
      if (!m.id && row) setTimeout(() => memberForm(row), 50);
    },
  })), 'Team');
}
function timeOffForm() {
  drawer('Time off', form([
    { name: 'member_id', label: 'Who', type: 'select', options: teamOpts(), value: S.me && S.me.id },
    { name: 'start_on', label: 'From', type: 'date', required: true, col: 1 },
    { name: 'end_on', label: 'Until', type: 'date', required: true, col: 1 },
    { name: 'reason', label: 'Reason', placeholder: 'Optional' },
  ], { submit: 'Request time off', onSave: async (v) => { if (v.end_on < v.start_on) throw new Error('The end date is before the start.'); await write('time_off', v); toast('Time off requested'); } }), 'Team');
}
function serviceForm(s = {}) {
  drawer(s.id ? s.name : 'New service', form([
    { name: 'name', label: 'Name', required: true, value: s.name },
    { name: 'description', label: 'Description', type: 'textarea', value: s.description },
    { name: 'pricing', label: 'How it is priced', type: 'select', options: [['quoted', 'Quoted per job'], ['hourly', 'Hourly rate'], ['minimum', 'Minimum per visit'], ['flat', 'Flat price or range']], value: s.pricing || 'quoted' },
    { name: 'price_from', label: 'From', type: 'money', value: s.price_from, col: 1 },
    { name: 'price_to', label: 'Up to', type: 'money', value: s.price_to, col: 1 },
    { name: 'est_hours', label: 'Typical hours', type: 'number', step: '0.25', value: s.est_hours, col: 1 },
    { name: 'active', label: 'Active', type: 'checkbox', text: 'Offered', value: s.id ? s.active : true, col: 1 },
    { name: 'notes', label: 'Pricing notes', value: s.notes, placeholder: 'e.g. Bagging adds $5' },
  ], { submit: s.id ? 'Save' : 'Add', onSave: async (v) => { await write('services', v, s.id); toast('Saved'); }, onDelete: s.id ? () => remove('services', s.id) : null }), 'Money');
}

// ---------- derived numbers ----------
const jobsOn = (day) => S.jobs.filter((j) => j.scheduled_on === day && j.status !== 'cancelled').sort((a, b) => (a.start_time || '99').localeCompare(b.start_time || '99'));
const doneIn = (from, to) => S.jobs.filter((j) => j.status === 'done' && j.scheduled_on && j.scheduled_on >= from && j.scheduled_on < to);
const sum = (list, k) => list.reduce((s, x) => s + (Number(x[k]) || 0), 0);
function memberStatus(m, day) {
  const off = S.timeOff.find((t) => t.member_id === m.id && t.status === 'approved' && t.start_on <= day && t.end_on >= day);
  if (off) return 'off';
  const a = S.availability.find((x) => x.member_id === m.id && x.day === day);
  if (a) return a.status;
  return S.jobs.some((j) => j.scheduled_on === day && (j.crew || []).includes(m.id) && j.status !== 'cancelled') ? 'working' : 'available';
}
function jobLine(j) {
  const c = customer(j.customer_id), sv = service(j.service_id);
  return [c && c.name, sv && sv.name].filter(Boolean).join(' · ') || j.title;
}

// ---------- views ----------
function viewToday() {
  const now = new Date(), today = todayStr(), tomorrow = iso(addDays(now, 1));
  const first = (S.me && S.me.name.split(' ')[0]) || 'there';
  const { from, to } = rangeDates(getRange());
  const toEx = iso(addDays(parseDay(to), 1));
  const inRange = doneIn(from, toEx);
  const revenue = sum(inRange, 'price');
  const wk0 = monday(now), thisWk = doneIn(iso(wk0), iso(addDays(wk0, 7))), lastWk = doneIn(iso(addDays(wk0, -7)), iso(wk0));
  const wkNow = sum(thisWk, 'price'), wkLast = sum(lastWk, 'price');
  const wkChange = wkLast ? Math.round(((wkNow - wkLast) / wkLast) * 1000) / 10 : null;
  const unpaid = S.jobs.filter((j) => j.status === 'done' && !j.paid);
  const todays = jobsOn(today), tomorrows = jobsOn(tomorrow);

  // things that need a decision, as one short strip
  const needs = [];
  const nNew = S.requests.filter((r) => r.status === 'new').length;
  const nDue = S.requests.filter((r) => r.next_action_at && new Date(r.next_action_at) < now && !['won', 'lost'].includes(r.status)).length;
  const nAppr = S.expenses.filter((x) => x.status === 'pending').length + S.timeOff.filter((t) => t.status === 'pending').length;
  const nCrew = todays.concat(tomorrows).filter((j) => !(j.crew || []).length).length;
  const nRepair = S.equipment.filter((e) => e.status === 'needs repair').length;
  if (nNew) needs.push([`${nNew} new request${nNew > 1 ? 's' : ''}`, '#/crm']);
  if (nDue) needs.push([`${nDue} follow-up${nDue > 1 ? 's' : ''} due`, '#/crm']);
  if (nAppr) needs.push([`${nAppr} to approve`, '#/approvals']);
  if (nCrew) needs.push([`${nCrew} job${nCrew > 1 ? 's' : ''} without crew`, '#/schedule']);
  if (nRepair) needs.push([`${nRepair} tool${nRepair > 1 ? 's' : ''} to repair`, '#/fleet']);
  const recentWeb = S.requests.slice(0, 3).filter((r) => r.source === 'Website');
  const alertsOff = recentWeb.length && recentWeb.every((r) => !r.text_sent && !r.email_sent);

  // 1. the green money card
  const moneyCard = el('section', { class: 'hq-card hq-t-money' },
    el('div', { class: 'hq-card-h' }, el('div', {}, el('h2', { text: 'Revenue' }), el('p', { class: 'hq-note', text: rangeLabel() })), el('a', { href: '#/finance', class: 'hq-t-go', 'aria-label': 'Open Finance' }, icon('right'))),
    el('div', { class: 'hq-t-moneybox hq-sk' }, el('span', { class: 'brand' }, logo(), 'Apali'),
      el('p', { class: 'l', text: 'Finished jobs' }), el('p', { class: 'big' }, money(revenue, true)),
      el('div', { class: 'foot' }, el('span', { text: `${inRange.length} job${inRange.length === 1 ? '' : 's'}` }), el('span', { text: inRange.length ? 'avg ' + money(revenue / inRange.length) : 'no jobs yet' }))));
  const weekCard = el('section', { class: 'hq-card hq-t-week' },
    el('p', { class: 'hq-note', text: 'This week' }),
    el('div', { class: 'row' }, el('p', { class: 'v', text: (wkNow >= 0 ? '+' : '') + money(wkNow) }), wkChange != null ? el('span', { class: 'hq-t-chip' + (wkChange < 0 ? ' down' : ''), text: (wkChange >= 0 ? '+' : '') + wkChange + '%' }) : el('span', { class: 'hq-note', text: 'vs ' + money(wkLast) + ' last week' })));

  // 2. jobs chart: the last six months, rounded hatched bars, this month in solid forest
  const mode = S.ui.todayChart || 'rev';
  const months = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)).map((d) => {
    const js = doneIn(iso(d), iso(new Date(d.getFullYear(), d.getMonth() + 1, 1)));
    return { label: d.toLocaleDateString('en-US', { month: 'short' }), rev: sum(js, 'price'), n: js.length };
  });
  const chartCard = el('section', { class: 'hq-card hq-t-chart' },
    el('div', { class: 'hq-card-h' }, el('div', { class: 'hq-t-title' }, el('span', { class: 'hq-ico' }, icon('analytics')), el('h2', { text: mode === 'rev' ? 'Revenue by month' : 'Jobs by month' })),
      el('div', { class: 'hq-t-toggle', role: 'group' }, ...[['rev', 'Revenue'], ['jobs', 'Jobs']].map(([k, l]) => el('button', { type: 'button', 'aria-pressed': String(mode === k), text: l, onclick: () => { S.ui.todayChart = k; render(); } })))),
    pillChart(months.map((m) => ({ label: m.label, v: mode === 'rev' ? m.rev : m.n })), mode === 'rev'));

  // 3. waiting on payment, with the last ten weeks of revenue drawn under it
  const weeks = Array.from({ length: 10 }, (_, i) => { const a = addDays(wk0, (i - 9) * 7); return sum(doneIn(iso(a), iso(addDays(a, 7))), 'price'); });
  const payCard = el('section', { class: 'hq-card hq-t-pay' },
    el('div', { class: 'hq-card-h' }, el('div', {}, el('h2', { text: 'Waiting on payment' }), el('p', { class: 'hq-note', text: `${unpaid.length} finished job${unpaid.length === 1 ? '' : 's'} not paid` })), el('a', { href: '#/finance', class: 'hq-t-go', 'aria-label': 'Open Finance' }, icon('right'))),
    el('p', { class: 'hq-t-balance', text: money(sum(unpaid, 'price'), true) }),
    sparkArea(weeks),
    el('div', { class: 'hq-t-pair' }, btn('Collect', () => { location.hash = '#/finance'; }, 'hq-btn-primary hq-btn-sm'), btn('Price a job', () => { S.draft = null; openQuote({}); }, 'hq-btn-quiet hq-btn-sm')));

  // 4. today: the run and who is working
  const working = S.team.filter((m) => m.active && memberStatus(m, today) === 'working');
  const crewCard = el('section', { class: 'hq-card hq-t-today' },
    el('div', { class: 'hq-card-h' }, el('div', { class: 'hq-t-title' }, el('span', { class: 'hq-ico' }, icon('today')), el('div', {}, el('h2', { text: "Today's run" }), el('p', { class: 'hq-note', text: `${todays.length} job${todays.length === 1 ? '' : 's'} today · ${tomorrows.length} tomorrow` })))),
    todays.length ? el('ul', { class: 'hq-rows' }, ...todays.map((j) => el('li', { class: 'hq-row', style: 'cursor:pointer', onclick: () => jobForm(j) },
      el('span', { class: 'hq-time', text: j.start_time ? time12(j.start_time) : 'Any time' }), el('div', { class: 't' }, el('p', { class: 'm', text: j.title }), el('p', { class: 's', text: jobLine(j) })), el('span', { class: 'r hq-money', text: money(j.price) })))) : el('p', { class: 'hq-empty', text: 'No jobs today.' }),
    el('div', { class: 'hq-t-crew hq-sk' }, el('div', {}, el('p', { class: 'm', text: 'Working today' }), el('p', { class: 'hq-note', text: working.length ? working.map((m) => m.name.split(' ')[0]).join(', ') : 'Nobody scheduled' })),
      el('a', { href: '#/team', class: 'hq-t-go', 'aria-label': 'Open Team' }, icon('right')),
      el('div', { class: 'faces' }, ...working.slice(0, 4).map((m) => el('span', { class: 'hq-av-dot', title: m.name, text: initials(m.name) })), working.length > 4 ? el('span', { class: 'hq-av-dot more', text: '+' + (working.length - 4) }) : null)));

  // 5. recent payments and requests
  const tab = S.ui.todayTab || 'pay';
  const payRows = S.jobs.filter((j) => j.status === 'done').sort((a, b) => (b.scheduled_on || '').localeCompare(a.scheduled_on || '')).slice(0, 6).map((j) => el('tr', { class: 'click', onclick: () => jobForm(j) },
    el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials((customer(j.customer_id) || {}).name || j.title) }), el('div', {}, el('p', { class: 'm', text: (customer(j.customer_id) || {}).name || j.title }), el('p', { class: 's', text: (service(j.service_id) || {}).name || j.title })))),
    el('td', { text: j.scheduled_on ? fmtShort.format(parseDay(j.scheduled_on)) : '' }), el('td', {}, el('span', { class: 'hq-t-dot ' + (j.paid ? 'ok' : 'wait'), text: j.paid ? 'Paid' : 'Waiting' })), el('td', { class: 'num hq-money', text: money(j.price, true) })));
  const reqRows = S.requests.slice(0, 6).map((r) => el('tr', { class: 'click', onclick: () => requestForm(r) },
    el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials(r.name) }), el('div', {}, el('p', { class: 'm', text: r.name }), el('p', { class: 's', text: (r.service || '') + (r.source ? ' · ' + r.source : '') })))),
    el('td', { text: fmtShort.format(new Date(r.created_at)) }), el('td', {}, el('span', { class: 'hq-t-dot ' + (r.status === 'won' ? 'ok' : r.status === 'lost' ? 'off' : 'wait'), text: label(REQ_STATUS, r.status) })), el('td', { class: 'num hq-money', text: r.quote_amount ? money(r.quote_amount, true) : '–' }), el('td', { class: 'hq-del-cell' }, reqTrash(r))));
  const tableCard = el('section', { class: 'hq-card hq-t-table' },
    el('div', { class: 'hq-card-h' }, el('div', {}, el('h2', { text: tab === 'pay' ? 'Recent payments' : 'Recent requests' }), el('p', { class: 'hq-note', text: tab === 'pay' ? 'Finished jobs, newest first' : 'Website, door to door and manual' })),
      el('div', { class: 'hq-t-toggle', role: 'group' }, ...[['pay', 'Payments'], ['req', 'Requests']].map(([k, l]) => el('button', { type: 'button', 'aria-pressed': String(tab === k), text: l, onclick: () => { S.ui.todayTab = k; render(); } })))),
    table(tab === 'pay' ? ['Customer', 'Date', 'Status', 'Amount'] : ['Name', 'Received', 'Status', 'Quote', ''], tab === 'pay' ? payRows : reqRows, tab === 'pay' ? 'No finished jobs yet.' : 'No requests yet.'));

  return [
    el('div', { class: 'hq-t-hello' }, el('h1', {}, 'Welcome back, ', el('span', { text: first })),
      el('div', { class: 'hq-t-needs' }, needs.length ? needs.map(([t, href]) => el('a', { href, class: 'hq-chip', text: t })) : el('span', { class: 'hq-note', text: 'Nothing needs you right now.' }))),
    alertsOff ? el('p', { class: 'hq-alert', text: 'Text and email alerts are not on yet, so new website requests only show up here. Add the Twilio and Resend keys in Supabase to get a text and an email for each one.' }) : null,
    el('div', { class: 'hq-t-grid' }, el('div', { class: 'hq-t-a' }, moneyCard, weekCard), chartCard, payCard, tableCard, crewCard),
  ];
}
// rounded, hatched bars; the last one (this month) solid with its value tagged above it
function pillChart(data, isMoney) {
  const W = 560, H = 230, P = 40, max = Math.max(isMoney ? 100 : 4, ...data.map((d) => d.v));
  const top = Math.ceil(max / (isMoney ? 500 : 2)) * (isMoney ? 500 : 2) || 1;
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H + 30}`, role: 'img', 'aria-label': data.map((d) => `${d.label} ${isMoney ? money(d.v) : d.v}`).join(', ') });
  const defs = svgEl('defs'); const pat = svgEl('pattern', { id: 'hq-hatch', width: '9', height: '9', patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(40)' });
  pat.append(svgEl('rect', { width: '9', height: '9', class: 'hb1' }), svgEl('line', { x1: '0', y1: '0', x2: '0', y2: '9', class: 'hl' })); defs.append(pat); s.append(defs);
  [0, 0.25, 0.5, 0.75, 1].forEach((f) => { const y = H - f * (H - 24); s.append(svgEl('line', { x1: P, x2: W, y1: y, y2: y, class: 'gl' })); const t = svgEl('text', { x: P - 8, y: y + 4, 'text-anchor': 'end', class: 'ax' }); t.textContent = isMoney ? (f * top >= 1000 ? '$' + (f * top / 1000).toFixed(f * top % 1000 ? 1 : 0) + 'k' : '$' + Math.round(f * top)) : String(Math.round(f * top)); s.append(t); });
  const bw = (W - P) / data.length, w = Math.min(64, bw * 0.62);
  data.forEach((d, i) => {
    const h = d.v ? Math.max(6, (d.v / top) * (H - 24)) : 4, x = P + i * bw + (bw - w) / 2, last = i === data.length - 1;
    const r = svgEl('rect', { x, y: H - h, width: w, height: h, rx: 2.5, class: (last ? 'pb on' : 'pb') + (d.v ? '' : ' zero') }); const tt = svgEl('title'); tt.textContent = `${d.label}: ${isMoney ? money(d.v) : d.v}`; r.append(tt); s.append(r);
    const t = svgEl('text', { x: x + w / 2, y: H + 22, 'text-anchor': 'middle', class: 'ax' }); t.textContent = d.label; s.append(t);
    if (last) {
      const lab = isMoney ? money(d.v) : String(d.v), tw = lab.length * 7.4 + 18, ty = H - h - 34;
      s.append(svgEl('rect', { x: x + w / 2 - tw / 2, y: ty, width: tw, height: 22, rx: 11, class: 'tagb' }));
      const tx = svgEl('text', { x: x + w / 2, y: ty + 15, 'text-anchor': 'middle', class: 'tagt' }); tx.textContent = lab; s.append(tx);
    }
  });
  return el('div', { class: 'hq-chart hq-pill' }, s);
}
function sparkArea(vals) {
  const W = 320, H = 90, max = Math.max(1, ...vals);
  const x = (i) => (i / (vals.length - 1)) * W, y = (v) => H - 8 - (v / max) * (H - 20);
  let d = `M${x(0)},${y(vals[0])}`;
  for (let i = 1; i < vals.length; i++) { const cx = (x(i - 1) + x(i)) / 2; d += ` C${cx},${y(vals[i - 1])} ${cx},${y(vals[i])} ${x(i)},${y(vals[i])}`; }
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Revenue for the last ten weeks' });
  s.append(svgEl('path', { d: d + ` L${W},${H} L0,${H} Z`, class: 'area' }), svgEl('path', { d, class: 'line' }));
  return el('div', { class: 'hq-spark' }, s);
}
const statRow = (l, v) => el('li', { class: 'hq-row' }, el('span', { class: 't', text: l }), el('span', { class: 'r', style: 'font-weight:400', text: String(v) }));

function viewSchedule() {
  const w0 = S.ui.week, days = Array.from({ length: 7 }, (_, i) => addDays(w0, i)), today = todayStr();
  const from = iso(w0), to = iso(addDays(w0, 7));
  const wk = S.jobs.filter((j) => j.scheduled_on >= from && j.scheduled_on < to && j.status !== 'cancelled');
  const unconfirmed = wk.filter((j) => j.status === 'scheduled').length;
  const offCount = S.team.filter((m) => m.active).reduce((n, m) => n + days.filter((d) => ['off', 'unavailable'].includes(memberStatus(m, iso(d)))).length, 0);
  const go = (n) => { S.ui.week = n === 0 ? monday(new Date()) : addDays(S.ui.week, n * 7); render(); };
  const week = el('div', { class: 'hq-week' }, ...days.map((d) => {
    const ds = iso(d), list = jobsOn(ds);
    const col = el('div', { class: 'hq-day' + (ds === today ? ' today' : ''), 'data-day': ds },
      el('div', { class: 'hq-dayh' }, el('span', { class: 'x', text: list.length ? list.length + ' · ' + money(sum(list, 'price')) : '' }), el('p', { class: 'd', text: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d) }), el('p', { class: 'n', text: String(d.getDate()) })),
      el('div', { class: 'hq-dayb' }, ...list.map((j) => {
        const c = el('button', { type: 'button', class: 'hq-jobcard ' + j.status, draggable: 'true', onclick: () => jobForm(j), 'aria-label': `${j.title}, ${fmtShort.format(d)}. Open to edit.` },
          el('span', { class: 'tm', text: j.start_time ? time12(j.start_time) + (j.end_time ? ' to ' + time12(j.end_time) : '') : 'Any time' }),
          el('b', { text: (customer(j.customer_id) || {}).name || j.title }), el('span', { class: 'c', text: (service(j.service_id) || {}).name || j.title }),
          (j.crew || []).length ? el('span', { class: 'c', text: ' · ' + j.crew.map((id) => (member(id) || {}).name || '').filter(Boolean).join(', ') }) : el('span', { class: 'c', style: 'color:var(--rust)', text: ' · no crew' }));
        c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', j.id); c.classList.add('dragging'); });
        c.addEventListener('dragend', () => c.classList.remove('dragging'));
        return c;
      })));
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', async (e) => {
      e.preventDefault(); col.classList.remove('drop');
      const id = e.dataTransfer.getData('text/plain'); const j = byId(S.jobs, id);
      if (!j || j.scheduled_on === ds) return;
      try { await write('jobs', { scheduled_on: ds }, id); render(); toast('Moved to ' + fmtLong.format(d)); } catch (ex) { toast('Could not move: ' + ex.message); }
    });
    return col;
  }));
  const unscheduled = S.jobs.filter((j) => !j.scheduled_on && !['done', 'cancelled'].includes(j.status));
  return [
    head('Operations', 'Schedule', 'Jobs for the week. Drag a card to another day to move it; the time and crew stay the same.', btn('New job', () => jobForm({}, { scheduled_on: iso(w0 <= new Date() && new Date() < addDays(w0, 7) ? new Date() : w0) }), 'hq-btn-primary', 'plus')),
    kpis(['This week', wk.length + ' jobs', wk.filter((j) => j.status === 'done').length + ' done'], ['Scheduled value', money(sum(wk, 'price'))],
      ['Unconfirmed', unconfirmed, 'Confirm with the customer', unconfirmed > 0], ['Crew days off', offCount, 'Unavailable or time off']),
    el('div', { class: 'hq-weeknav' }, el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Previous week', onclick: () => go(-1) }, icon('left')), el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'This week', onclick: () => go(0) }), el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Next week', onclick: () => go(1) }, icon('right')),
      el('b', { text: `${fmtShort.format(w0)} to ${fmtShort.format(addDays(w0, 6))}, ${addDays(w0, 6).getFullYear()}` })),
    week,
    unscheduled.length ? el('div', { style: 'margin-top:18px' }, card('Not on the calendar', 'Unscheduled jobs', null, el('ul', { class: 'hq-rows' }, ...unscheduled.map((j) => el('li', { class: 'hq-row', style: 'cursor:pointer', onclick: () => jobForm(j) }, el('div', { class: 't' }, el('p', { class: 'm', text: j.title }), el('p', { class: 's', text: jobLine(j) })), el('span', { class: 'hq-link r', text: 'Pick a day' })))))) : null,
  ];
}

function viewJobs() {
  const q = S.ui.jobQ.toLowerCase();
  const filters = [['upcoming', 'Upcoming'], ['done', 'Done'], ['unpaid', 'Done, unpaid'], ['all', 'All']];
  const list = S.jobs.filter((j) => {
    const f = S.ui.jobFilter;
    if (f === 'upcoming' && ['done', 'cancelled'].includes(j.status)) return false;
    if (f === 'done' && j.status !== 'done') return false;
    if (f === 'unpaid' && !(j.status === 'done' && !j.paid)) return false;
    if (!q) return true;
    const c = customer(j.customer_id);
    return [j.title, j.address, j.notes, c && c.name].some((v) => v && v.toLowerCase().includes(q));
  }).sort((a, b) => S.ui.jobFilter === 'upcoming' ? (a.scheduled_on || '9').localeCompare(b.scheduled_on || '9') : (b.scheduled_on || '').localeCompare(a.scheduled_on || ''));
  const unpaid = S.jobs.filter((j) => j.status === 'done' && !j.paid);
  return [
    head('Operations', 'Jobs', 'Every job, from booked to paid.', btn('New job', () => jobForm(), 'hq-btn-primary', 'plus')),
    kpis(['Upcoming', S.jobs.filter((j) => !['done', 'cancelled'].includes(j.status)).length], ['Done this month', doneIn(iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), '9999').length],
      ['Waiting on payment', money(sum(unpaid, 'price')), unpaid.length + ' jobs', unpaid.length > 0], ['Average job', money(S.jobs.filter((j) => j.status === 'done').length ? sum(S.jobs.filter((j) => j.status === 'done'), 'price') / S.jobs.filter((j) => j.status === 'done').length : null)]),
    el('section', { class: 'hq-card' },
      el('div', { class: 'hq-toolbar' }, searchBox(S.ui.jobQ, 'Search jobs, customers, addresses', (v) => { S.ui.jobQ = v; rerenderKeepFocus(); })),
      chips(filters, S.ui.jobFilter, (k) => { S.ui.jobFilter = k; render(); }),
      table(['Day', 'Job', 'Crew', 'Status', 'Price', 'Paid'], list.map((j) => {
        const st = el('select', { class: 'hq-select', 'aria-label': 'Status' }, ...JOB_STATUS.map(([k, l]) => el('option', { value: k, text: l, selected: j.status === k })));
        st.addEventListener('click', (e) => e.stopPropagation());
        st.addEventListener('change', async () => { try { await write('jobs', { status: st.value }, j.id); toast('Saved'); render(); } catch (e) { toast(e.message); } });
        const paid = el('input', { type: 'checkbox', checked: j.paid, 'aria-label': 'Paid' });
        paid.addEventListener('click', (e) => e.stopPropagation());
        paid.addEventListener('change', async () => { try { await write('jobs', { paid: paid.checked }, j.id); toast(paid.checked ? 'Marked paid' : 'Marked unpaid'); } catch (e) { toast(e.message); } });
        return el('tr', { class: 'click', onclick: () => jobForm(j) },
          el('td', {}, el('p', { class: 'm', text: j.scheduled_on ? fmtShort.format(parseDay(j.scheduled_on)) : 'Not set' }), el('p', { class: 's', text: j.start_time ? time12(j.start_time) : '' })),
          el('td', {}, el('p', { class: 'm', text: j.title }), el('p', { class: 's', text: jobLine(j) })),
          el('td', {}, crewDots(j.crew)), el('td', {}, st), el('td', { class: 'num hq-money', text: money(j.price) }), el('td', {}, paid));
      }), 'No jobs match.')),
  ];
}
function rerenderKeepFocus() {
  const a = document.activeElement, sel = a && a.getAttribute('aria-label'), pos = a && a.selectionStart;
  render();
  if (sel) { const n = document.querySelector(`#page input[aria-label="${CSS.escape(sel)}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ } } }
}

function viewApprovals() {
  const exp = S.expenses.filter((x) => x.status === 'pending'), off = S.timeOff.filter((t) => t.status === 'pending');
  const act = (table, row, status, msg) => async () => { try { await write(table, { status }, row.id); toast(msg); render(); } catch (e) { toast(e.message); } };
  return [
    head('Operations', 'Approvals', 'Expenses and time off waiting for a yes or no.'),
    kpis(['Expenses waiting', exp.length, money(sum(exp, 'amount'), true), exp.length > 0], ['Time off waiting', off.length, null, off.length > 0], ['Approved this month', S.expenses.filter((x) => x.status !== 'pending' && x.status !== 'declined' && x.spent_on >= iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1))).length, 'Expenses'], ['To pay back', money(sum(S.expenses.filter((x) => x.status === 'approved' && x.reimburse), 'amount'), true)]),
    el('div', { class: 'hq-grid2' },
      card('Team', 'Expenses', null, exp.length ? el('ul', { class: 'hq-rows' }, ...exp.map((x) => el('li', { class: 'hq-row' }, el('span', { class: 'hq-ico' }, icon('expenses')),
        el('div', { class: 't' }, el('p', { class: 'm', text: `${x.vendor} · ${money(x.amount, true)}` }), el('p', { class: 's', text: `${fmtShort.format(parseDay(x.spent_on))} · ${x.category} · ${(member(x.member_id) || {}).name || ''}` })),
        x.receipt_path ? el('button', { type: 'button', class: 'hq-link', text: 'Receipt', onclick: () => openReceipt(x.receipt_path) }) : null,
        el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'Decline', onclick: act('expenses', x, 'declined', 'Declined') }),
        el('button', { type: 'button', class: 'hq-btn hq-btn-sm hq-btn-primary', text: 'Approve', onclick: act('expenses', x, 'approved', 'Approved') })))) : el('p', { class: 'hq-empty', text: 'No expenses waiting.' })),
      card('Team', 'Time off', btn('Request', timeOffForm, 'hq-btn-sm'), off.length ? el('ul', { class: 'hq-rows' }, ...off.map((t) => el('li', { class: 'hq-row' }, el('span', { class: 'hq-ico' }, icon('availability')),
        el('div', { class: 't' }, el('p', { class: 'm', text: (member(t.member_id) || {}).name || 'Someone' }), el('p', { class: 's', text: `${fmtShort.format(parseDay(t.start_on))} to ${fmtShort.format(parseDay(t.end_on))}${t.reason ? ' · ' + t.reason : ''}` })),
        el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'Decline', onclick: act('time_off', t, 'declined', 'Declined') }),
        el('button', { type: 'button', class: 'hq-btn hq-btn-sm hq-btn-primary', text: 'Approve', onclick: act('time_off', t, 'approved', 'Approved') })))) : el('p', { class: 'hq-empty', text: 'No time off waiting.' }))),
  ];
}

function viewFleet() {
  const live = S.equipment.filter((e) => e.status !== 'retired');
  return [
    head('Operations', 'Fleet', 'Every mower, trimmer, blower and battery. All electric.', btn('Add equipment', () => equipmentForm(), 'hq-btn-primary', 'plus')),
    kpis(['In service', live.length], ['Ready', live.filter((e) => e.status === 'ready').length], ['Charging', live.filter((e) => e.status === 'charging').length], ['Needs repair', live.filter((e) => e.status === 'needs repair').length, null, live.some((e) => e.status === 'needs repair')]),
    S.equipment.length ? el('div', { class: 'hq-grid3' }, ...S.equipment.map((e) => {
      const st = el('select', { class: 'hq-select', 'aria-label': 'Status of ' + e.name }, ...EQUIP_STATUS.map((k) => el('option', { value: k, text: cap(k), selected: e.status === k })));
      st.addEventListener('change', async () => { try { await write('equipment', { status: st.value }, e.id); toast('Saved'); render(); } catch (ex) { toast(ex.message); } });
      return el('section', { class: 'hq-card hq-svc' }, el('div', { class: 'hq-card-h' }, el('div', {}, el('span', { class: 'hq-eyebrow', text: cap(e.kind) }), el('h2', { text: e.name })), tag(e.status)),
        e.model ? el('p', { class: 'hq-note', text: e.model }) : null, e.notes ? el('p', { text: e.notes }) : null,
        el('div', { class: 'hq-formbar', style: 'margin-top:auto' }, st, el('span', { class: 'hq-note', text: e.last_service_on ? 'Serviced ' + fmtShort.format(parseDay(e.last_service_on)) : '' }), el('button', { type: 'button', class: 'hq-link', style: 'margin-left:auto', text: 'Edit', onclick: () => equipmentForm(e) })));
    })) : el('section', { class: 'hq-card' }, el('p', { class: 'hq-empty', text: 'Add your mowers, trimmers, blowers and batteries to track what is ready, charging or in for repair.' })),
  ];
}

function viewCRM(q) {
  if (q.get('id')) { const r = byId(S.requests, q.get('id')); if (r) setTimeout(() => requestForm(r), 0); }
  const now = Date.now(), d30 = now - 30 * DAY, qq = S.ui.reqQ.toLowerCase();
  const due = S.requests.filter((r) => r.next_action_at && new Date(r.next_action_at) < new Date() && !['won', 'lost'].includes(r.status));
  const new30 = S.requests.filter((r) => new Date(r.created_at) > d30);
  const decided = new30.filter((r) => ['won', 'lost'].includes(r.status));
  const counts = S.requests.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  const list = S.requests.filter((r) => (S.ui.reqFilter === 'all' || r.status === S.ui.reqFilter || (S.ui.reqFilter === 'due' && due.includes(r)))
    && (!qq || [r.name, r.email, r.phone, r.notes, r.service, r.address].some((v) => v && v.toLowerCase().includes(qq))));
  return [
    head('Sales', 'Requests', 'Every inquiry from first contact to a booked job. Work the list top to bottom, then book straight from the request.',
      btn('Download CSV', exportCSV, '', 'download'), btn('New lead', () => requestForm(), 'hq-btn-primary', 'plus')),
    kpis(['Due now', due.length, 'Calls and follow-ups', due.length > 0], ['Open pipeline', money(sum(S.requests.filter((r) => r.status === 'quoted'), 'quote_amount')), S.requests.filter((r) => !['won', 'lost'].includes(r.status)).length + ' open'],
      ['New, 30 days', new30.length, new30.filter((r) => r.status === 'won').length + ' won'], ['Close rate, 30 days', pct(decided.filter((r) => r.status === 'won').length, decided.length), decided.length ? decided.length + ' decided' : 'None decided yet']),
    el('section', { class: 'hq-card' },
      el('div', { class: 'hq-toolbar' }, searchBox(S.ui.reqQ, 'Name, phone, email, notes', (v) => { S.ui.reqQ = v; rerenderKeepFocus(); })),
      chips([['all', 'All ' + S.requests.length], ['due', 'Due ' + due.length], ...REQ_STATUS.map(([k, l]) => [k, l + ' ' + (counts[k] || 0)])], S.ui.reqFilter, (k) => { S.ui.reqFilter = k; render(); }),
      table(['Lead', 'Interested in', 'Source', 'Next step', 'Quote', 'Status', ''], list.map((r) => {
        const late = r.next_action_at && new Date(r.next_action_at) < new Date() && !['won', 'lost'].includes(r.status);
        const st = el('select', { class: 'hq-select', 'aria-label': 'Status for ' + r.name }, ...REQ_STATUS.map(([k, l]) => el('option', { value: k, text: l, selected: r.status === k })));
        st.addEventListener('click', (e) => e.stopPropagation());
        st.addEventListener('change', async () => { try { await write('quote_requests', { status: st.value, updated_at: new Date().toISOString() }, r.id); toast('Saved'); render(); } catch (e) { toast(e.message); } });
        return el('tr', { class: 'click', onclick: () => requestForm(r) },
          el('td', {}, el('p', { class: 'm', text: r.name }), el('p', { class: 's', text: r.phone || r.email || '' })),
          el('td', {}, el('p', { text: r.service }), el('p', { class: 's', text: fmtWhen.format(new Date(r.created_at)) })),
          el('td', {}, el('p', { text: r.source || 'Website' })),
          el('td', {}, r.next_action ? el('p', { style: late ? 'color:var(--rust);font-weight:400' : null, text: r.next_action }) : el('p', { class: 's', text: r.status === 'new' ? 'Reply' : '–' }), r.next_action_at ? el('p', { class: 's', text: fmtWhen.format(new Date(r.next_action_at)) }) : null),
          el('td', { class: 'num hq-money', text: money(r.quote_amount) }), el('td', {}, st), el('td', { class: 'hq-del-cell' }, reqTrash(r)));
      }), 'No requests match.')),
  ];
}
// delete a quote request (from the website form or added by hand) after a confirm; quotes and jobs made from it stay
async function deleteRequest(r) {
  if (!confirm(`Delete ${r.name}'s request? This cannot be undone.`)) return false;
  try { await remove('quote_requests', r.id); toast('Request deleted'); render(); return true; } catch (e) { toast(e.message); return false; }
}
const reqTrash = (r) => el('button', { type: 'button', class: 'hq-iconbtn hq-del', 'aria-label': `Delete ${r.name}'s request`, title: 'Delete request', onclick: (e) => { e.stopPropagation(); deleteRequest(r); } }, icon('trash'));
function exportCSV() {
  const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const head = ['Received', 'Name', 'Service', 'Phone', 'Email', 'Source', 'Status', 'Quote', 'Next step', 'Next step at', 'Address', 'Notes'];
  const lines = [head.map(cell).join(',')].concat(S.requests.map((r) => [new Date(r.created_at).toISOString(), r.name, r.service, r.phone, r.email, r.source, r.status, r.quote_amount, r.next_action, r.next_action_at, r.address, r.notes].map(cell).join(',')));
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  el('a', { href: url, download: 'apali-requests-' + todayStr() + '.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function viewCustomers(q) {
  const id = q.get('id');
  if (id) { const c = customer(id); if (c) return customerDetail(c); }
  const qq = S.ui.custQ.toLowerCase();
  const stats = new Map();
  for (const j of S.jobs) { if (!j.customer_id) continue; const s = stats.get(j.customer_id) || { n: 0, spent: 0, last: '' }; if (j.status !== 'cancelled') s.n++; if (j.status === 'done') { s.spent += Number(j.price) || 0; if ((j.scheduled_on || '') > s.last) s.last = j.scheduled_on; } stats.set(j.customer_id, s); }
  const list = S.customers.filter((c) => !qq || [c.name, c.phone, c.email, c.address, c.notes].some((v) => v && v.toLowerCase().includes(qq)));
  const repeat = [...stats.values()].filter((s) => s.n > 1).length;
  return [
    head('Sales', 'Customers', 'Everyone you have worked for or quoted, with their jobs and what they have spent.', btn('New customer', () => customerForm(), 'hq-btn-primary', 'plus')),
    kpis(['Customers', S.customers.length], ['Repeat customers', repeat, pct(repeat, S.customers.length) + ' come back'], ['Lifetime revenue', money([...stats.values()].reduce((s, x) => s + x.spent, 0))], ['New, 30 days', S.customers.filter((c) => Date.now() - new Date(c.created_at) < 30 * DAY).length]),
    el('section', { class: 'hq-card' },
      el('div', { class: 'hq-toolbar' }, searchBox(S.ui.custQ, 'Name, phone, address', (v) => { S.ui.custQ = v; rerenderKeepFocus(); })),
      table(['Customer', 'Contact', 'Address', 'Jobs', 'Spent', 'Last job'], list.map((c) => {
        const s = stats.get(c.id) || { n: 0, spent: 0, last: '' };
        return el('tr', { class: 'click', onclick: () => { location.hash = '#/customers?id=' + c.id; } },
          el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials(c.name) }), el('div', {}, el('p', { class: 'm', text: c.name }), el('p', { class: 's', text: c.source || '' })))),
          el('td', {}, el('p', { text: c.phone || '' }), el('p', { class: 's', text: c.email || '' })), el('td', { text: c.address || '' }),
          el('td', { text: String(s.n) }), el('td', { class: 'num hq-money', text: money(s.spent) }), el('td', { text: s.last ? fmtShort.format(parseDay(s.last)) : '–' }));
      }), S.customers.length ? 'No customers match.' : 'No customers yet. Turn a request into a customer, or add one.')),
  ];
}
function customerDetail(c) {
  const jobs = S.jobs.filter((j) => j.customer_id === c.id).sort((a, b) => (b.scheduled_on || '').localeCompare(a.scheduled_on || ''));
  const reqs = S.requests.filter((r) => r.customer_id === c.id);
  const done = jobs.filter((j) => j.status === 'done');
  return [
    el('a', { href: '#/customers', class: 'hq-link', style: 'display:inline-flex;gap:4px;align-items:center;margin-bottom:10px', text: '← All customers' }),
    head(c.source || 'Customer', c.name, [c.address, c.phone, c.email].filter(Boolean).join(' · '),
      c.phone ? el('a', { href: 'tel:' + c.phone, class: 'hq-btn' }, icon('phone'), 'Call') : null, c.email ? el('a', { href: 'mailto:' + c.email, class: 'hq-btn' }, icon('mail'), 'Email') : null,
      btn('Edit', () => customerForm(c)), btn('Book a job', () => jobForm({}, { customer_id: c.id, address: c.address, title: '' }), 'hq-btn-primary', 'plus')),
    kpis(['Jobs', jobs.filter((j) => j.status !== 'cancelled').length], ['Spent', money(sum(done, 'price'))], ['Average job', money(done.length ? sum(done, 'price') / done.length : null)], ['Unpaid', money(sum(done.filter((j) => !j.paid), 'price')), null, done.some((j) => !j.paid)]),
    el('div', { class: 'hq-grid-7-5' },
      card('History', 'Jobs', null, table(['Day', 'Job', 'Status', 'Price'], jobs.map((j) => el('tr', { class: 'click', onclick: () => jobForm(j) }, el('td', { text: j.scheduled_on ? fmtShort.format(parseDay(j.scheduled_on)) : 'Not set' }), el('td', {}, el('p', { class: 'm', text: j.title })), el('td', {}, tag(j.status, label(JOB_STATUS, j.status))), el('td', { class: 'num hq-money', text: money(j.price) }))), 'No jobs yet.')),
      el('div', { class: 'hq-stack' },
        card('Notes', 'About this yard', btn('Edit', () => customerForm(c), 'hq-btn-sm'), el('p', { style: 'white-space:pre-line', text: c.notes || 'No notes yet.' })),
        reqs.length ? card('Sales', 'Requests', null, el('ul', { class: 'hq-rows' }, ...reqs.map((r) => el('li', { class: 'hq-row', style: 'cursor:pointer', onclick: () => requestForm(r) }, el('div', { class: 't' }, el('p', { class: 'm', text: r.service }), el('p', { class: 's', text: fmtWhen.format(new Date(r.created_at)) })), tag(r.status, label(REQ_STATUS, r.status)))))) : null)),
  ];
}

function viewDoors() {
  const d30 = Date.now() - 30 * DAY;
  const all = S.knocks.filter((k) => S.ui.knockWho === 'all' || k.member_id === S.ui.knockWho);
  const recent = all.filter((k) => new Date(k.created_at) > d30);
  const talks = recent.filter((k) => !['no answer'].includes(k.result));
  const counts = recent.reduce((m, k) => ((m[k.result] = (m[k.result] || 0) + 1), m), {});
  const hours = Array.from({ length: 11 }, (_, i) => i + 9).map((hr) => { const at = all.filter((k) => new Date(k.created_at).getHours() === hr); return [time12(pad(hr) + ':00').replace(':00', ''), at.length, `${at.length} doors · ${at.filter((k) => ['interested', 'booked'].includes(k.result)).length} leads`]; });
  const reps = S.team.filter((m) => m.active).map((m) => { const mine = S.knocks.filter((k) => k.member_id === m.id && new Date(k.created_at) > d30); return { m, doors: mine.length, talk: mine.filter((k) => k.result !== 'no answer').length, lead: mine.filter((k) => ['interested', 'booked'].includes(k.result)).length, booked: mine.filter((k) => k.result === 'booked').length }; }).filter((r) => r.doors);
  const who = el('select', { class: 'hq-select', 'aria-label': 'Whose doors' }, el('option', { value: 'all', text: 'Everyone' }), ...S.team.map((m) => el('option', { value: m.id, text: m.name, selected: S.ui.knockWho === m.id })));
  who.addEventListener('change', () => { S.ui.knockWho = who.value; render(); });
  return [
    head('Sales', 'Door to door', 'Every door the team knocks, how it went, and which doors turn into jobs. Last 30 days.', who, btn('Log a door', knockForm, 'hq-btn-primary', 'plus')),
    kpis(['Doors', recent.length], ['Conversations', talks.length, pct(talks.length, recent.length) + ' of doors'], ['Leads', recent.filter((k) => ['interested', 'booked'].includes(k.result)).length, pct(recent.filter((k) => ['interested', 'booked'].includes(k.result)).length, talks.length) + ' of conversations', false], ['Booked from doors', counts.booked || 0]),
    el('section', { class: 'hq-card', style: 'margin-bottom:18px' }, el('div', { class: 'hq-chips', style: 'margin:0' }, ...KNOCK.map(([k, l, c]) => el('span', { class: 'hq-chip', style: 'cursor:default' }, el('i', { style: 'background:' + c }), `${l} · ${counts[k] || 0}`)))),
    el('div', { class: 'hq-grid2' },
      card('This month', 'Reps', null, table(['Rep', 'Doors', 'Talked', 'Leads', 'Booked'], reps.map((r) => el('tr', {}, el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials(r.m.name) }), el('span', { class: 'm', text: r.m.name }))), el('td', { text: String(r.doors) }), el('td', { text: pct(r.talk, r.doors) }), el('td', { text: String(r.lead) }), el('td', { text: String(r.booked) }))), 'No doors logged in the last 30 days.')),
      card(S.ui.knockWho === 'all' ? 'Everyone' : (member(S.ui.knockWho) || {}).name, 'Best hours', null, barList(hours, all.length, 'Log doors to see which hours work best.'))),
    card('Log', 'Recent doors', null, all.length ? el('ul', { class: 'hq-rows' }, ...all.slice(0, 30).map((k) => el('li', { class: 'hq-row' }, el('div', { class: 't' }, el('p', { class: 'm', text: k.address }), el('p', { class: 's', text: `${fmtWhen.format(new Date(k.created_at))} · ${(member(k.member_id) || {}).name || ''}${k.notes ? ' · ' + k.notes : ''}` })), tag(k.result, label(KNOCK, k.result)),
      ['interested'].includes(k.result) ? el('button', { type: 'button', class: 'hq-link', text: 'Make a lead', onclick: () => requestForm({ name: '', address: k.address, source: 'Door to door', notes: k.notes }) }) : null))) : el('p', { class: 'hq-empty', text: 'No doors logged yet.' })),
  ];
}

function viewTeam() {
  const today = todayStr();
  const nextJob = (m) => S.jobs.filter((j) => (j.crew || []).includes(m.id) && j.scheduled_on && j.scheduled_on >= today && !['done', 'cancelled'].includes(j.status)).sort((a, b) => a.scheduled_on.localeCompare(b.scheduled_on))[0];
  const active = S.team.filter((m) => m.active);
  return [
    head('Team', 'Team', 'Who is working, who is out, and who can sign in. Open anyone to set their code.', btn('Availability', () => { location.hash = '#/availability'; }, '', 'availability'), btn('Add member', () => memberForm(), 'hq-btn-primary', 'plus')),
    kpis(['Active team', active.length], ['Working today', active.filter((m) => memberStatus(m, today) === 'working').length], ['Out today', active.filter((m) => ['off', 'unavailable'].includes(memberStatus(m, today))).length], ['Time off waiting', S.timeOff.filter((t) => t.status === 'pending').length, null, S.timeOff.some((t) => t.status === 'pending')]),
    el('section', { class: 'hq-card' }, table(['Person', 'Today', 'Next job', 'Jobs done', 'Tier', 'Sign in', 'Status'], S.team.map((m) => {
      const nj = nextJob(m), st = memberStatus(m, today), done = S.jobs.filter((j) => j.status === 'done' && (j.crew || []).includes(m.id));
      return el('tr', { class: 'click', onclick: () => memberForm(m) },
        el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials(m.name) }), el('div', {}, el('p', { class: 'm', text: m.name }), el('p', { class: 's', text: m.title || '' })))),
        el('td', {}, tag(st, { working: 'Working', off: 'Time off', unavailable: 'Unavailable', prefer: 'Wants work', available: 'Free' }[st])),
        el('td', {}, nj ? el('p', { class: 'm', text: fmtShort.format(parseDay(nj.scheduled_on)) + (nj.start_time ? ' · ' + time12(nj.start_time) : '') }) : el('p', { class: 's', text: 'None scheduled' }), nj ? el('p', { class: 's', text: jobLine(nj) }) : null),
        el('td', {}, el('p', { text: String(done.length) }), el('p', { class: 's', text: money(sum(done, 'price')) })),
        el('td', {}, el('p', { text: m.tier || '–' })),
        el('td', {}, S.codes.get(m.id) ? tag('ready', 'Has code') : tag('pending', 'No code')),
        el('td', {}, tag(m.active ? 'won' : 'lost', m.active ? 'Active' : 'Inactive')));
    }))),
  ];
}

function viewAvailability() {
  const w0 = S.ui.availWeek, days = Array.from({ length: 7 }, (_, i) => addDays(w0, i));
  const go = (n) => { S.ui.availWeek = n === 0 ? monday(new Date()) : addDays(S.ui.availWeek, n * 7); render(); };
  const NEXT = { available: 'prefer', prefer: 'unavailable', unavailable: null };
  const TXT = { available: 'Available', prefer: 'Wants work', unavailable: 'Unavailable', off: 'Time off' };
  const grid = el('table', { class: 'hq-avail' },
    el('thead', {}, el('tr', {}, el('th', { text: 'Person' }), ...days.map((d) => el('th', {}, el('div', { class: 'hq-note', text: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d) }), el('div', { style: 'font-family:var(--serif);font-size:22px', text: String(d.getDate()) }))))),
    el('tbody', {}, ...S.team.filter((m) => m.active).map((m) => el('tr', {}, el('td', {}, el('div', { class: 'hq-person' }, el('span', { class: 'hq-av-dot', text: initials(m.name) }), el('span', { class: 'm', text: m.name }))),
      ...days.map((d) => {
        const ds = iso(d), off = S.timeOff.find((t) => t.member_id === m.id && t.status === 'approved' && t.start_on <= ds && t.end_on >= ds);
        const row = S.availability.find((a) => a.member_id === m.id && a.day === ds), st = off ? 'off' : row ? row.status : 'available';
        const b = el('button', { type: 'button', class: 'hq-av ' + (row || off ? st : ''), disabled: !!off, 'aria-label': `${m.name}, ${fmtLong.format(d)}: ${TXT[st]}. Tap to change.`, text: TXT[st] });
        b.addEventListener('click', async () => {
          const next = row ? NEXT[row.status] : 'available';
          try {
            if (next) { const { data, error } = await db.from('availability').upsert({ member_id: m.id, day: ds, status: next }).select(); if (error) throw error; S.availability = S.availability.filter((a) => !(a.member_id === m.id && a.day === ds)).concat(data); }
            else { const { error } = await db.from('availability').delete().eq('member_id', m.id).eq('day', ds); if (error) throw error; S.availability = S.availability.filter((a) => !(a.member_id === m.id && a.day === ds)); }
            render();
          } catch (e) { toast(e.message); }
        });
        return el('td', {}, b);
      })))));
  const upcoming = S.timeOff.filter((t) => t.end_on >= todayStr() && t.status !== 'declined').sort((a, b) => a.start_on.localeCompare(b.start_on));
  return [
    head('Team', 'Availability', 'Tap a day to cycle: available, wants work, unavailable. Approved time off shows on its own.', btn('Request time off', timeOffForm, 'hq-btn-primary', 'plus')),
    el('div', { class: 'hq-weeknav' }, el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Previous week', onclick: () => go(-1) }, icon('left')), el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'This week', onclick: () => go(0) }), el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Next week', onclick: () => go(1) }, icon('right')), el('b', { text: `${fmtShort.format(w0)} to ${fmtShort.format(addDays(w0, 6))}` })),
    el('section', { class: 'hq-card', style: 'margin-bottom:18px' }, el('div', { class: 'hq-tablewrap' }, grid)),
    card('Coming up', 'Time off', null, upcoming.length ? el('ul', { class: 'hq-rows' }, ...upcoming.map((t) => el('li', { class: 'hq-row' }, el('span', { class: 'hq-av-dot', text: initials((member(t.member_id) || {}).name) }), el('div', { class: 't' }, el('p', { class: 'm', text: (member(t.member_id) || {}).name || '' }), el('p', { class: 's', text: `${fmtShort.format(parseDay(t.start_on))} to ${fmtShort.format(parseDay(t.end_on))}${t.reason ? ' · ' + t.reason : ''}` })), tag(t.status)))) : el('p', { class: 'hq-empty', text: 'No time off coming up.' })),
  ];
}

function viewExpenses() {
  const m0 = iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const month = S.expenses.filter((x) => x.spent_on >= m0 && x.status !== 'declined');
  const owed = S.expenses.filter((x) => x.status === 'approved' && x.reimburse);
  const F = { approve: (x) => x.status === 'pending', payback: (x) => x.status === 'approved' && x.reimburse, mine: (x) => S.me && x.member_id === S.me.id, all: () => true };
  const list = S.expenses.filter(F[S.ui.expFilter]);
  const byCat = EXP_CATS.map((c) => [cap(c), sum(month.filter((x) => x.category === c), 'amount')]).filter((r) => r[1]);
  const set = (x, status, msg) => async (e) => { e.stopPropagation(); try { await write('expenses', { status }, x.id); toast(msg); render(); } catch (ex) { toast(ex.message); } };
  return [
    head('Team', 'Expenses', 'Receipts, approvals and paying the team back.', btn('Add a receipt', () => expenseForm(), 'hq-btn-primary', 'camera')),
    kpis(['This month', money(sum(month, 'amount'), true), month.length + ' receipts'], ['Owed to the team', money(sum(owed, 'amount'), true), owed.length + ' to pay back', owed.length > 0], ['To approve', S.expenses.filter((x) => x.status === 'pending').length, null, S.expenses.some((x) => x.status === 'pending')], ['Biggest category', byCat.length ? byCat.sort((a, b) => b[1] - a[1])[0][0] : '–']),
    el('div', { class: 'hq-grid-7-5' },
      el('section', { class: 'hq-card' },
        chips([['approve', `To approve (${S.expenses.filter(F.approve).length})`], ['payback', `To pay back (${owed.length})`], ['mine', 'Mine'], ['all', 'All']], S.ui.expFilter, (k) => { S.ui.expFilter = k; render(); }),
        list.length ? el('ul', { class: 'hq-rows' }, ...list.map((x) => el('li', { class: 'hq-row', style: 'cursor:pointer', onclick: () => expenseForm(x) },
          el('div', { class: 't' }, el('p', { class: 'm', text: x.vendor }), el('p', { class: 's', text: `${fmtShort.format(parseDay(x.spent_on))} · ${x.category} · ${(member(x.member_id) || {}).name || ''}` }), el('div', { style: 'margin-top:6px' }, tag(x.status, { pending: 'Waiting for approval', approved: x.reimburse ? 'Approved, pay back' : 'Approved', paid: 'Paid back', declined: 'Declined' }[x.status]))),
          x.receipt_path ? el('button', { type: 'button', class: 'hq-link', text: 'Receipt', onclick: (e) => { e.stopPropagation(); openReceipt(x.receipt_path); } }) : null,
          x.status === 'pending' ? el('button', { type: 'button', class: 'hq-btn hq-btn-sm hq-btn-primary', text: 'Approve', onclick: set(x, 'approved', 'Approved') }) : null,
          x.status === 'approved' && x.reimburse ? el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'Mark paid back', onclick: set(x, 'paid', 'Marked paid back') }) : null,
          el('span', { class: 'r hq-money', text: money(x.amount, true) })))) : el('p', { class: 'hq-empty', text: 'Nothing here.' })),
      card('This month', 'By category', null, barList(byCat.map(([l, n]) => [l, n, money(n, true)]), sum(month, 'amount'), 'No expenses this month.', true))),
  ];
}

function viewMarketing(q) {
  const tab = q.get('tab') || 'overview';
  const tabs = [['overview', 'Overview'], ['videos', 'Video scripts']];
  const nav = el('div', { class: 'hq-pr-tabs', role: 'tablist' }, ...tabs.map(([k, l]) => el('a', { href: '#/marketing?tab=' + k, role: 'tab', 'aria-selected': String(k === tab), class: 'hq-chip', text: l })));
  if (tab === 'videos') {
    const reel = q.get('reel') && byId(S.reels, q.get('reel'));
    if (reel) return viewReel(reel);
    return [head('Growth', 'Marketing', 'Reels for @apali.atl, one folder per posting date.', btn('New reel', () => reelForm(), 'hq-btn-primary', 'plus')), nav, viewReelFolders()];
  }
  const [h, ...rest] = marketingOverview();
  return [h, nav, ...rest];
}
function marketingOverview() {
  const d30 = Date.now() - 30 * DAY, d90 = Date.now() - 90 * DAY;
  const req90 = S.requests.filter((r) => new Date(r.created_at) > d90);
  const bySrc = new Map(); req90.forEach((r) => bySrc.set(r.source || 'Website', (bySrc.get(r.source || 'Website') || 0) + 1));
  const won = new Map(); req90.filter((r) => r.status === 'won').forEach((r) => won.set(r.source || 'Website', (won.get(r.source || 'Website') || 0) + 1));
  const v30 = S.visits.filter((v) => new Date(v.created_at) > d30), sess = v30.filter((v) => v.new_session);
  const ref = new Map(); sess.forEach((v) => ref.set(v.referrer_host || 'Direct or typed in', (ref.get(v.referrer_host || 'Direct or typed in') || 0) + 1));
  const web30 = S.requests.filter((r) => (r.source || 'Website') === 'Website' && new Date(r.created_at) > d30).length;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 30 }, (_, i) => ({ t: today.getTime() - (29 - i) * DAY, n: 0 }));
  S.visits.forEach((v) => { if (!v.new_session) return; const d = new Date(v.created_at); d.setHours(0, 0, 0, 0); const x = days.find((y) => y.t === d.getTime()); if (x) x.n++; });
  return [
    head('Growth', 'Marketing', 'Where leads come from and how the website is doing.'),
    kpis(['Website visits, 30 days', sess.length, v30.length + ' page views'], ['Website requests, 30 days', web30], ['Visits that asked for a quote', pct(web30, sess.length)], ['Door-to-door leads, 30 days', S.knocks.filter((k) => new Date(k.created_at) > d30 && ['interested', 'booked'].includes(k.result)).length]),
    el('div', { class: 'hq-grid2' },
      card('Last 90 days', 'Requests by source', null, barList([...bySrc].sort((a, b) => b[1] - a[1]).map(([s, n]) => [s, n, `${n} · ${won.get(s) || 0} won`]), req90.length, 'No requests in the last 90 days.')),
      card('Last 30 days', 'Website visits per day', null, lineChart(days.map((d) => ({ label: fmtShort.format(new Date(d.t)), n: d.n })))),
      card('Last 30 days', 'Where visitors come from', null, barList([...ref].sort((a, b) => b[1] - a[1]).slice(0, 8), sess.length, 'No visits counted yet.')),
      card('All time', 'How customers found us', null, (() => { const m = new Map(); S.customers.forEach((c) => m.set(c.source || 'Not sure', (m.get(c.source || 'Not sure') || 0) + 1)); return barList([...m].sort((a, b) => b[1] - a[1]), S.customers.length, 'No customers yet.'); })())),
  ];
}

// ================= Marketing > Video scripts: reels in date folders, each with a check-off mind map =================
const BRANCHES = [
  ['plan', 'Plan', 'Hook, script, approval'],
  ['film', 'Film', 'Every shot in the script'],
  ['edit', 'Edit', 'Cut, text, sound, cover'],
  ['post', 'Post', 'Caption and going live'],
  ['results', 'Results', 'How it did'],
];
const DEFAULT_STEPS = {
  plan: ['Pick the hook', 'Write the script', 'Fact-check every claim', 'Both founders approve'],
  film: ['Film every shot in the script'],
  edit: ['Rough cut to time', 'On-screen text', 'Sound and music', 'Crop to 9:16', 'Cover frame'],
  post: ['Caption and hashtags', 'Posted to @apali.atl', 'Shared to story'],
  results: ['24-hour numbers', '7-day numbers'],
};
const RESULT_FIELDS = [['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['saves', 'Saves'], ['follows', 'New follows'], ['leads', 'Leads']];
const stepsOf = (reelId) => S.reelSteps.filter((s) => s.reel_id === reelId);
const branchSteps = (reelId, b) => stepsOf(reelId).filter((s) => s.branch === b).sort((a, c) => a.sort - c.sort);
const safeUrl = (u) => (/^https:\/\//i.test(u || '') ? u : null);
const reelHref = (r) => '#/marketing?tab=videos&reel=' + r.id;
function reelProgress(reelId) { const st = stepsOf(reelId); return { done: st.filter((s) => s.done_at).length, total: st.length }; }
function nextStep(reelId) {
  for (const [b, name] of BRANCHES) { const s = branchSteps(reelId, b).find((x) => !x.done_at); if (s) return name + ': ' + s.label; }
  return null;
}
function folderLabel(day) {
  if (!day) return ['No date yet', 'Pick a posting date when it is ready'];
  const d = parseDay(day), diff = dayDiff(day, todayStr());
  const when = diff === 0 ? 'Posting today' : diff === 1 ? 'Posting tomorrow' : diff > 1 ? `Posting in ${diff} days` : diff === -1 ? 'Posted yesterday' : `Posted ${-diff} days ago`;
  return [d.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }), when];
}
function progressBar(done, total) {
  return el('span', { class: 'hq-rl-bar', role: 'img', 'aria-label': `${done} of ${total} steps done` }, el('span', { style: `transform:scaleX(${total ? (done / total).toFixed(3) : 0})` }));
}

function viewReelFolders() {
  if (!S.reels.length) return card(null, 'No reels yet', null, el('p', { class: 'hq-empty', text: 'Start one with New reel. Each reel gets a folder for its posting date and a map of steps to check off.' }));
  // upcoming dates first (soonest on top), then reels with no date, then past dates (newest first)
  const t = todayStr(), groups = new Map();
  for (const r of S.reels) { const k = r.post_on || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const keys = [...groups.keys()];
  const order = [...keys.filter((k) => k && k >= t).sort(), ...keys.filter((k) => !k), ...keys.filter((k) => k && k < t).sort().reverse()];
  return el('div', { class: 'hq-folders' }, ...order.map((k) => {
    const [title, sub] = folderLabel(k || null), list = groups.get(k);
    return el('section', { class: 'hq-folder' + (k && k < t ? ' past' : '') },
      el('div', { class: 'hq-folder-tab', 'aria-hidden': 'true' }),
      el('div', { class: 'hq-folder-h' },
        el('div', {}, el('h2', { text: title }), el('p', { class: 'hq-note', text: sub + ' · ' + list.length + (list.length === 1 ? ' reel' : ' reels') })),
        el('button', { type: 'button', class: 'hq-link', text: 'Add a reel', onclick: () => reelForm(null, k || null) })),
      el('ul', { class: 'hq-rl' }, ...list.map((r) => {
        const p = reelProgress(r.id), nx = nextStep(r.id);
        return el('li', {}, el('a', { href: reelHref(r), class: 'hq-rl-row' },
          el('span', { class: 'hq-rl-t' }, el('b', { text: r.title }), el('span', { class: 'hq-note', text: p.total && p.done === p.total ? 'Every step done' : nx ? 'Next: ' + nx : 'No steps yet' })),
          el('span', { class: 'hq-rl-p' }, progressBar(p.done, p.total), el('span', { class: 'hq-note', text: `${p.done}/${p.total}` })),
          icon('right')));
      })));
  }));
}

async function toggleStep(step) {
  const done = !step.done_at;
  const before = { done_at: step.done_at, done_by: step.done_by };
  Object.assign(step, { done_at: done ? new Date().toISOString() : null, done_by: done ? (S.me && S.me.id) || null : null });
  render();
  try { await write('reel_steps', { done_at: step.done_at, done_by: step.done_by }, step.id); }
  catch (e) { Object.assign(step, before); render(); toast('Could not save: ' + e.message); }
}

// the mind map: the reel in the middle, a branch per stage, a pill per step (tap to check off)
function reelMap(reel) {
  const branchNode = (b, name) => {
    const st = branchSteps(reel.id, b), d = st.filter((s) => s.done_at).length;
    return el('button', { type: 'button', class: 'hq-mm-branch', 'data-b': b, 'aria-label': `${name}: ${d} of ${st.length} done. Edit steps`, onclick: () => stepsForm(reel, b) },
      el('b', { text: name }), el('span', { text: st.length ? `${d}/${st.length} done` : 'Add steps' }));
  };
  const pill = (s) => {
    const who = s.done_by && member(s.done_by);
    return el('button', { type: 'button', class: 'hq-mm-step', 'data-b': s.branch, 'aria-pressed': String(!!s.done_at), title: s.done_at ? `Done${who ? ' by ' + who.name : ''} ${fmtWhen.format(new Date(s.done_at))}` : 'Tap when done', onclick: () => toggleStep(s) },
      el('i', { 'aria-hidden': 'true' }, svgCheck()), el('span', { text: s.label }));
  };
  const p = reelProgress(reel.id);
  const center = el('div', { class: 'hq-mm-center' }, el('b', { text: reel.title }),
    el('span', { text: reel.post_on ? folderLabel(reel.post_on)[0] : 'No posting date yet' }),
    el('span', { class: 'hq-mm-prog' }, progressBar(p.done, p.total), `${p.done} of ${p.total} done`));
  const col = (b) => { const [, name] = BRANCHES.find((x) => x[0] === b); return el('div', { class: 'hq-mm-group', 'data-b': b }, branchNode(b, name), el('div', { class: 'hq-mm-leaves' }, ...branchSteps(reel.id, b).map(pill))); };
  const stage = el('div', { class: 'hq-mm-stage' },
    el('div', { class: 'hq-mm-l' }, col('plan'), col('post')),
    el('div', { class: 'hq-mm-c' }, center),
    el('div', { class: 'hq-mm-r' }, col('film'), col('edit')),
    el('div', { class: 'hq-mm-b' }, col('results')));
  const lines = svgEl('svg', { class: 'hq-mm-lines', 'aria-hidden': 'true' });
  const wrap = el('div', { class: 'hq-mm', role: 'group', 'aria-label': 'Steps for this reel' }, lines, stage);
  // draw the curves from the real positions once laid out, and again whenever the size changes
  const draw = () => {
    if (!wrap.isConnected) { ro.disconnect(); return; }
    const box = wrap.getBoundingClientRect();
    if (!box.width) return;
    lines.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    lines.setAttribute('width', box.width); lines.setAttribute('height', box.height);
    lines.replaceChildren();
    const r = (n) => { const b = n.getBoundingClientRect(); return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top, cx: b.left - box.left + b.width / 2, cy: b.top - box.top + b.height / 2 }; };
    const curve = (a, z, b, horiz, done) => {
      const path = horiz
        ? `M${a.x},${a.y} C${(a.x + z.x) / 2},${a.y} ${(a.x + z.x) / 2},${z.y} ${z.x},${z.y}`
        : `M${a.x},${a.y} C${a.x},${(a.y + z.y) / 2} ${z.x},${(a.y + z.y) / 2} ${z.x},${z.y}`;
      lines.append(svgEl('path', { d: path, class: 'hq-mm-line' + (done ? ' done' : ''), 'data-b': b }));
    };
    const stacked = wrap.classList.contains('stack');
    const c = r(center);
    wrap.querySelectorAll('.hq-mm-group').forEach((g) => {
      const b = g.dataset.b, node = r(g.querySelector('.hq-mm-branch'));
      const left = ['plan', 'post'].includes(b), bottom = b === 'results';
      if (stacked) {
        const x = node.l + 18;
        g.querySelectorAll('.hq-mm-step').forEach((s) => {
          const sr = r(s), y = sr.cy;
          lines.append(svgEl('path', { d: `M${x},${node.b} V${y - 8} Q${x},${y} ${x + 8},${y} H${sr.l}`, class: 'hq-mm-line' + (s.getAttribute('aria-pressed') === 'true' ? ' done' : ''), 'data-b': b }));
        });
        return;
      }
      if (bottom) curve({ x: c.cx, y: c.b }, { x: node.cx, y: node.t }, b, false, false);
      else curve({ x: left ? c.l : c.r, y: c.cy }, { x: left ? node.r : node.l, y: node.cy }, b, true, false);
      g.querySelectorAll('.hq-mm-step').forEach((s) => {
        const sr = r(s), done = s.getAttribute('aria-pressed') === 'true';
        if (bottom) curve({ x: node.cx, y: node.b }, { x: sr.cx, y: sr.t }, b, false, done);
        else curve({ x: left ? node.l : node.r, y: node.cy }, { x: left ? sr.r : sr.l, y: sr.cy }, b, true, done);
      });
    });
  };
  // spread out like a mind map when every side fits; otherwise stack each branch under the reel
  const fit = () => {
    wrap.classList.remove('stack');
    wrap.classList.add('measure'); // read each step's one-line width (capped at the pill's max) before deciding
    const tight = wrap.clientWidth < 700 || [...wrap.querySelectorAll('.hq-mm-l .hq-mm-group, .hq-mm-r .hq-mm-group')].some((g) => {
      const leaves = [...g.querySelectorAll('.hq-mm-step')];
      const need = g.querySelector('.hq-mm-branch').offsetWidth + 36 + Math.max(0, ...leaves.map((x) => Math.min(x.offsetWidth, 220)));
      return need > g.parentElement.clientWidth + 1;
    });
    wrap.classList.remove('measure');
    wrap.classList.toggle('stack', tight);
    draw();
  };
  let lastW = 0;
  const ro = new ResizeObserver(() => { if (wrap.clientWidth !== lastW) { lastW = wrap.clientWidth; fit(); } else draw(); });
  ro.observe(wrap);
  requestAnimationFrame(fit);
  return wrap;
}
function svgCheck() { const s = svgEl('svg', { viewBox: '0 0 16 16' }); s.append(svgEl('path', { d: 'M3.5 8.5l3 3 6-7' })); return s; }

function viewReel(reel) {
  watchReel(reel.id);
  const beats = Array.isArray(reel.beats) ? reel.beats : [], clips = Array.isArray(reel.clips) ? reel.clips : [], res = reel.results || {};
  const edit = (title, fn) => el('button', { type: 'button', class: 'hq-link', text: title, onclick: fn });
  const scriptTable = beats.length ? el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table hq-script' },
    el('thead', {}, el('tr', {}, el('th', { text: 'Time' }), el('th', { text: 'On screen' }), el('th', { text: 'Voiceover / text' }))),
    el('tbody', {}, ...beats.map((x) => el('tr', {}, el('td', { 'data-label': 'Time', class: 'nowrap', text: x.time || '' }), el('td', { 'data-label': 'On screen', text: x.screen || '' }), el('td', { 'data-label': 'Voiceover / text', text: x.voice || '' })))))) : el('p', { class: 'hq-empty', text: 'No script yet.' });
  const clipList = clips.length ? el('ul', { class: 'hq-clips' }, ...clips.map((x) => el('li', {}, el('span', { class: 'hq-note', text: x.beat || '' }),
    safeUrl(x.url) ? el('a', { href: safeUrl(x.url), target: '_blank', rel: 'noopener', class: 'hq-link', text: x.label || x.url }) : el('span', { text: x.label || '' })))) : el('p', { class: 'hq-empty', text: 'No footage links yet.' });
  const copyBtn = el('button', { type: 'button', class: 'hq-btn hq-btn-sm hq-btn-quiet', text: 'Copy caption', onclick: async () => {
    try { await navigator.clipboard.writeText([reel.caption, reel.hashtags].filter(Boolean).join('\n\n')); toast('Caption copied'); } catch (e) { toast('Could not copy here'); } } });
  const resultCol = (k, name) => { const r = res[k] || {}; return el('div', { class: 'hq-res' }, el('h3', { text: name }),
    el('dl', {}, ...RESULT_FIELDS.flatMap(([f, l]) => [el('dt', { text: l }), el('dd', { text: r[f] == null || r[f] === '' ? '–' : Number(r[f]).toLocaleString('en-US') })]))); };
  return [
    el('a', { href: '#/marketing?tab=videos', class: 'hq-link', style: 'display:inline-flex;gap:4px;align-items:center;margin-bottom:10px', text: '← All video scripts' }),
    head(reel.post_on ? folderLabel(reel.post_on)[0] : 'No posting date yet', reel.title, reel.hook || null, btn('Edit details', () => reelForm(reel), '', null)),
    reelMap(reel),
    el('div', { class: 'hq-grid2' },
      card('Script', 'Shot by shot', el('div', { class: 'hq-actions' }, beats.length ? edit('Add film steps', () => filmStepsFromScript(reel)) : null, edit('Edit', () => scriptForm(reel))), scriptTable),
      card('Footage', 'Clips and links', edit('Edit', () => clipsForm(reel)), clipList),
      card('Caption', 'For the post', el('div', { class: 'hq-actions' }, reel.caption ? copyBtn : null, edit('Edit', () => captionForm(reel))),
        reel.caption ? el('p', { class: 'hq-pre', text: reel.caption }) : el('p', { class: 'hq-empty', text: 'No caption yet.' }),
        reel.hashtags ? el('p', { class: 'hq-note hq-pre', text: reel.hashtags }) : null),
      card('Results', 'After posting', edit('Edit', () => resultsForm(reel)), el('div', { class: 'hq-res2' }, resultCol('d1', '24 hours'), resultCol('d7', '7 days')))),
    card('Before posting', 'Honesty checks', edit('Edit', () => checksForm(reel)), reel.checks ? el('ul', { class: 'hq-checklist' }, ...reel.checks.split('\n').filter((l) => l.trim()).map((l) => el('li', { text: l.trim() }))) : el('p', { class: 'hq-empty', text: 'Note any claim that needs a source or a caveat.' })),
  ];
}

// keep check-offs in sync while a reel is open: pull its steps every 15 seconds
let reelTimer = null;
function watchReel(id) {
  clearInterval(reelTimer);
  reelTimer = setInterval(async () => {
    const r = currentRoute();
    if (r.id !== 'marketing' || r.q.get('reel') !== id || document.visibilityState !== 'visible') { if (r.q.get('reel') !== id) clearInterval(reelTimer); return; }
    if (document.querySelector('.hq-drawer')) return;
    const { data, error } = await db.from('reel_steps').select('*').eq('reel_id', id).order('sort');
    if (error || !data) return;
    const sig = (l) => l.map((s) => s.id + s.label + s.done_at + s.sort).sort().join('|');
    if (sig(data) === sig(stepsOf(id))) return;
    S.reelSteps = S.reelSteps.filter((s) => s.reel_id !== id).concat(data);
    render();
  }, 15000);
}

function reelForm(reel, day) {
  const isNew = !reel;
  drawer(isNew ? 'New reel' : 'Reel details', form([
    { name: 'title', label: 'Working title', value: reel && reel.title, required: true, placeholder: 'Gas blowers vs. Apali' },
    { name: 'post_on', label: 'Posting date (its folder)', type: 'date', value: reel ? reel.post_on : day },
    { name: 'hook', label: 'Hook (first 2 seconds)', type: 'textarea', value: reel && reel.hook, max: 600 },
    { name: 'notes', label: 'Notes', type: 'textarea', value: reel && reel.notes, max: 4000 },
    isNew ? { type: 'note', text: 'It starts with the standard steps: Plan, Film, Edit, Post and Results. Tap a branch on the map to change them.' } : null,
  ].filter(Boolean), {
    submit: isNew ? 'Create reel' : 'Save',
    onSave: async (v) => {
      if (!isNew) { await write('reels', { ...v, updated_at: new Date().toISOString() }, reel.id); toast('Saved'); return; }
      const row = await write('reels', { ...v, created_by: (S.me && S.me.id) || null });
      const steps = Object.entries(DEFAULT_STEPS).flatMap(([branch, labels]) => labels.map((label, i) => ({ reel_id: row.id, branch, label, sort: i + 1 })));
      await write('reel_steps', steps);
      location.hash = reelHref(row);
      toast('Reel created');
    },
    onDelete: isNew ? null : async () => { await remove('reels', reel.id); S.reelSteps = S.reelSteps.filter((s) => s.reel_id !== reel.id); location.hash = '#/marketing?tab=videos'; },
    deleteLabel: 'Delete this reel',
  }), isNew ? 'Video scripts' : reel.title);
}

// a small editor for repeating rows (script beats, clips, steps): add, remove and reorder lines
function rowsEditor(cols, rows, blank) {
  const list = el('div', { class: 'hq-rows-ed' });
  const addRow = (vals) => {
    const inputs = cols.map(([k, l, type]) => { const i = type === 'textarea' ? el('textarea', { 'aria-label': l, placeholder: l, rows: 2 }) : el('input', { type: 'text', 'aria-label': l, placeholder: l }); i.value = (vals && vals[k]) || ''; i.dataset.k = k; return i; });
    const row = el('div', { class: 'hq-row-ed' }, el('div', { class: 'hq-row-in' }, ...inputs),
      el('div', { class: 'hq-row-tools' },
        el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Move up', onclick: () => { if (row.previousElementSibling) list.insertBefore(row, row.previousElementSibling); } }, icon('up')),
        el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Remove', onclick: () => row.remove() }, icon('trash'))));
    list.append(row);
    return inputs[0];
  };
  rows.forEach(addRow);
  const add = el('button', { type: 'button', class: 'hq-btn hq-btn-sm hq-btn-quiet', onclick: () => addRow(blank).focus() }, icon('plus'), 'Add a line');
  const read = () => [...list.children].map((r) => Object.fromEntries([...r.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value.trim()]))).filter((o) => Object.values(o).some(Boolean));
  return { node: el('div', {}, list, add), read };
}
function rowsDrawer(title, eyebrow, editor, onSave, note) {
  const err = el('span', { class: 'hq-err', 'aria-live': 'polite' });
  const save = el('button', { type: 'submit', class: 'hq-btn hq-btn-primary', text: 'Save' });
  const f = el('form', { class: 'hq-form', novalidate: true }, note ? el('p', { class: 'hq-note', text: note }) : null, editor.node,
    el('div', { class: 'hq-formbar' }, save, el('button', { type: 'button', class: 'hq-btn hq-btn-quiet', text: 'Cancel', onclick: closeDrawer }), err));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); save.disabled = true; err.textContent = '';
    try { await onSave(editor.read()); closeDrawer(); render(); toast('Saved'); } catch (ex) { err.textContent = ex.message || 'That did not save.'; } finally { save.disabled = false; }
  });
  drawer(title, f, eyebrow);
}
function scriptForm(reel) {
  const ed = rowsEditor([['time', 'Time, e.g. 0–3s'], ['screen', 'What is on screen', 'textarea'], ['voice', 'Voiceover or on-screen text', 'textarea']], reel.beats || [], {});
  rowsDrawer('Script', reel.title, ed, (rows) => write('reels', { beats: rows, updated_at: new Date().toISOString() }, reel.id), 'One line per beat. The arrow moves a line up.');
}
function clipsForm(reel) {
  const ed = rowsEditor([['beat', 'Which beat, e.g. 0–3s'], ['label', 'What it is'], ['url', 'Link (https://…)']], reel.clips || [], {});
  rowsDrawer('Footage', reel.title, ed, (rows) => {
    const bad = rows.find((r) => r.url && !safeUrl(r.url));
    if (bad) throw new Error('Links must start with https://');
    return write('reels', { clips: rows, updated_at: new Date().toISOString() }, reel.id);
  }, 'Paste links to stock clips or to your own footage in Google Drive or iCloud.');
}
function stepsForm(reel, b) {
  const [, name, sub] = BRANCHES.find((x) => x[0] === b), current = branchSteps(reel.id, b);
  const ed = rowsEditor([['label', 'Step']], current.map((s) => ({ label: s.label, id: s.id })), {});
  // keep each step's id on its row so check-offs survive a rename or a move
  [...ed.node.querySelectorAll('.hq-row-ed')].forEach((r, i) => { r.dataset.id = current[i].id; });
  rowsDrawer(name + ' steps', reel.title, ed, async () => {
    const rows = [...ed.node.querySelectorAll('.hq-row-ed')].map((r) => ({ id: r.dataset.id || null, label: r.querySelector('[data-k]').value.trim() })).filter((r) => r.label);
    const keep = new Set(rows.map((r) => r.id).filter(Boolean));
    for (const s of current) if (!keep.has(s.id)) await remove('reel_steps', s.id);
    for (const [i, r] of rows.entries()) {
      if (r.id) { const s = byId(S.reelSteps, r.id); if (s.label !== r.label || s.sort !== i + 1) await write('reel_steps', { label: r.label.slice(0, 160), sort: i + 1 }, r.id); }
      else await write('reel_steps', { reel_id: reel.id, branch: b, label: r.label.slice(0, 160), sort: i + 1 });
    }
  }, sub + '. Checked steps stay checked when you rename or move them.');
}
async function filmStepsFromScript(reel) {
  const have = new Set(branchSteps(reel.id, 'film').map((s) => s.label.toLowerCase()));
  const add = (reel.beats || []).map((x) => (x.screen || '').trim().slice(0, 160)).filter((l) => l && !have.has(l.toLowerCase()));
  if (!add.length) { toast('Every shot already has a film step'); return; }
  const start = branchSteps(reel.id, 'film').length;
  try { await write('reel_steps', add.map((label, i) => ({ reel_id: reel.id, branch: 'film', label, sort: start + i + 1 }))); render(); toast(`Added ${add.length} film step${add.length > 1 ? 's' : ''}`); }
  catch (e) { toast('Could not add: ' + e.message); }
}
function captionForm(reel) {
  drawer('Caption', form([
    { name: 'caption', label: 'Caption', type: 'textarea', value: reel.caption, max: 4000 },
    { name: 'hashtags', label: 'Hashtags', type: 'textarea', value: reel.hashtags, max: 1000 },
  ], { onSave: async (v) => { await write('reels', { ...v, updated_at: new Date().toISOString() }, reel.id); toast('Saved'); } }), reel.title);
}
function checksForm(reel) {
  drawer('Honesty checks', form([
    { type: 'note', text: 'One check per line: claims that need a source, wording to keep, things not to say.' },
    { name: 'checks', label: 'Checks', type: 'textarea', value: reel.checks, max: 4000 },
  ], { onSave: async (v) => { await write('reels', { ...v, updated_at: new Date().toISOString() }, reel.id); toast('Saved'); } }), reel.title);
}
function resultsForm(reel) {
  const res = reel.results || {};
  const fields = [['d1', '24 hours'], ['d7', '7 days']].flatMap(([k, l]) => RESULT_FIELDS.map(([f, fl]) => ({ name: k + '_' + f, label: `${fl}, ${l}`, type: 'number', min: 0, value: (res[k] || {})[f], col: true })));
  drawer('Results', form([{ type: 'note', text: 'Numbers from Instagram Insights. Leads = quote requests that mention the reel.' }, ...fields], {
    onSave: async (v) => {
      const out = { d1: {}, d7: {} };
      for (const [k, val] of Object.entries(v)) { const [p, f] = k.split('_'); if (val != null) out[p][f] = val; }
      await write('reels', { results: out, updated_at: new Date().toISOString() }, reel.id); toast('Saved');
    },
  }), reel.title);
}

function viewServices() {
  const done = S.jobs.filter((j) => j.status === 'done');
  const stat = (s) => { const js = done.filter((j) => j.service_id === s.id); return { n: js.length, rev: sum(js, 'price') }; };
  const top = S.services.map((s) => [s, stat(s).rev]).sort((a, b) => b[1] - a[1])[0];
  const priceText = (s) => s.pricing === 'quoted' ? ['Quoted', 'per job'] : s.pricing === 'hourly' ? [money(s.price_from || S.settings.hourly_rate), 'per hour'] : s.pricing === 'minimum' ? [money(s.price_from || S.settings.mowing_minimum), 'minimum per visit'] : [s.price_to ? `${money(s.price_from)}–${money(s.price_to)}` : money(s.price_from), 'flat'];
  return [
    head('Money', 'Services', 'What you offer on the website and how each is selling. Prices are worked out in Pricing.', btn('Price a job', () => openQuote({}), '', 'calc'), btn('New service', () => serviceForm(), 'hq-btn-primary', 'plus')),
    kpis(['Completed jobs', done.length, money(sum(done, 'price'))], ['Top service', top && top[1] ? top[0].name : '–'], ['Average job', money(done.length ? sum(done, 'price') / done.length : null)], ['Minimum job', money(S.settings.min_job), `Mowing only ${money(S.settings.mowing_minimum)} · bagging +${money(S.settings.bagging_fee)}`]),
    el('div', { class: 'hq-grid3' }, ...S.services.map((s) => { const st = stat(s), [p, unit] = priceText(s);
      return el('section', { class: 'hq-card hq-svc', style: s.active ? null : 'opacity:.55' }, el('div', { class: 'hq-card-h' }, el('h2', { text: s.name }), el('button', { type: 'button', class: 'hq-link', text: 'Edit', onclick: () => serviceForm(s) })),
        el('p', { class: 'hq-note', text: s.description || '' }), s.notes ? el('p', { class: 'hq-note', style: 'color:var(--moss)', text: s.notes }) : null,
        el('p', { class: 'p' }, p, ' ', el('small', { text: unit })),
        el('div', { class: 'st' }, el('span', {}, el('b', { text: String(st.n) }), 'jobs'), el('span', {}, el('b', { text: money(st.rev) }), 'revenue'), el('span', {}, el('b', { text: money(st.n ? st.rev / st.n : null) }), 'average'))); })),
  ];
}

// ================= Pricing: the Sheet's quote, crew pay, monthly split and rates =================
const catOf = (name) => S.cats.find((c) => c.name === name) || { labor_rate: 0, crew_pct: 0, kind: 'work' };
const quoteFor = (kind, id) => S.quotes.find((q) => (kind === 'job' ? q.job_id : q.request_id) === id);
const fmtN = (n, d = 2) => (n == null || !isFinite(n) ? '–' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
const pctTxt = (f) => (f == null ? '–' : Math.round(Number(f) * 1000) / 10 + '%');
// a line as priced now: the rate row plus its category's labor rate and crew %
function liveLine(r) { const c = catOf(r.category); return { rate_id: r.id, name: r.name, category: r.category, kind: c.kind, unit: r.unit, mh: Number(r.mh_per_unit), cost: Number(r.material_cost), markup: Number(r.markup), disposal: Number(r.disposal), labor_rate: Number(c.labor_rate), crew_pct: Number(c.crew_pct) }; }
const pricingSettings = () => ({ min_job: Number(S.settings.min_job), mowing_minimum: Number(S.settings.mowing_minimum), bagging_fee: Number(S.settings.bagging_fee), round_to: Number(S.settings.round_to) });

function blankDraft(extra = {}) {
  return { id: null, request_id: null, job_id: null, customer_id: null, title: '', crew: Number(S.settings.default_crew) || 2, bagging: false, override: '', qty: {}, snap: null, ...extra };
}
function draftFromQuote(q) {
  const snap = {}, qty = {};
  for (const l of q.lines || []) { snap[l.rate_id || l.name] = l; qty[l.rate_id || l.name] = l.qty; }
  return { id: q.id, request_id: q.request_id, job_id: q.job_id, customer_id: q.customer_id, title: q.title || '', crew: q.crew_size, bagging: q.bagging, override: q.override_price ?? '', qty, snap, settings: q.settings };
}
function openQuote({ request_id, job_id, id }) {
  const existing = id ? byId(S.quotes, id) : request_id ? quoteFor('request', request_id) : job_id ? quoteFor('job', job_id) : null;
  if (existing) { S.draft = draftFromQuote(existing); S.draft.step = null; }
  else {
    const r = request_id && byId(S.requests, request_id), j = job_id && byId(S.jobs, job_id);
    S.draft = blankDraft({ request_id: request_id || null, job_id: job_id || null, customer_id: (r && r.customer_id) || (j && j.customer_id) || null, title: r ? `${r.service || 'Quote'} for ${r.name}` : j ? j.title : '' });
  }
  if (location.hash === '#/pricing?tab=quote') render(); else location.hash = '#/pricing?tab=quote';
}
// rows the quote shows: every current rate, plus any line of a saved quote whose rate is gone
function draftRows(d) {
  const rows = S.rates.filter((r) => r.active || (d.qty[r.id] != null && d.qty[r.id] !== '')).map((r) => ({ key: r.id, line: d.snap && d.snap[r.id] ? { ...d.snap[r.id] } : liveLine(r) }));
  if (d.snap) for (const [k, l] of Object.entries(d.snap)) if (!rows.some((x) => x.key === k)) rows.push({ key: k, line: { ...l } });
  return rows;
}
function computeDraft(d) {
  const rows = draftRows(d);
  const lines = rows.map(({ key, line }) => ({ ...line, key, qty: d.qty[key] }));
  const st = d.snap && d.settings ? d.settings : pricingSettings();
  return { rows, st, res: priceQuote(lines, st, { crew: d.crew, bagging: d.bagging, override: d.override }) };
}

function viewPricing(q) {
  const tab = q.get('tab') || 'quote';
  const tabs = [['quote', 'Quote'], ['saved', 'Saved quotes'], ['crew', 'Crew pay'], ['month', 'Monthly split'], ['rates', 'Rates & settings']];
  const nav = el('div', { class: 'hq-pr-tabs', role: 'tablist' }, ...tabs.map(([k, l]) => el('a', { href: '#/pricing?tab=' + k, role: 'tab', 'aria-selected': String(k === tab), class: 'hq-chip', text: l })));
  const body = tab === 'saved' ? viewSavedQuotes() : tab === 'crew' ? viewCrewPay(q) : tab === 'month' ? viewMonthly() : tab === 'rates' ? viewRates() : viewQuote();
  return [head('Money', 'Pricing', 'Same math as the pricing Sheet: man-hours × labor rate, materials with markup, dump fees at cost.'), nav, ...[].concat(body)];
}

// ---------- quote: one question at a time, like the website's quote form ----------
const unitText = (u) => String(u || '').replace(/^per\s+/i, '');
function quoteSteps(d) { return ['who', 'what', ...(d.picked || []).map((k) => 'qty:' + k), 'extras', 'price']; }
function viewQuote() {
  if (!S.draft) S.draft = blankDraft();
  const d = S.draft;
  if (!d.picked) d.picked = draftRows(d).filter((r) => d.qty[r.key] != null && d.qty[r.key] !== '').map((r) => r.key);
  const steps = quoteSteps(d);
  if (d.step == null) d.step = d.id ? steps.length - 1 : (d.request_id || d.job_id) ? 1 : 0;
  d.step = Math.max(0, Math.min(d.step, steps.length - 1));
  const stepId = steps[d.step];
  const { rows } = computeDraft(d);
  const rowOf = (k) => rows.find((r) => r.key === k);
  const go = (n) => { d.step = Math.max(0, Math.min(n, quoteSteps(d).length - 1)); d.dir = n > (d._last ?? 0) ? 1 : -1; d._last = d.step; render(); const c = $('.hq-qw-card'); if (c) { const f = c.querySelector('input:not([type=checkbox]), button.qrow'); if (f && matchMedia('(pointer:fine)').matches) f.focus({ preventScroll: true }); } };
  const next = el('button', { type: 'button', class: 'hq-btn hq-btn-rust', text: 'Next' });
  next.addEventListener('click', () => go(d.step + 1));
  const back = d.step > 0 ? el('button', { type: 'button', class: 'hq-qw-back', text: 'Back', onclick: () => go(d.step - 1) }) : null;
  const pill = el('span', { class: 'hq-qw-total' });
  const syncPill = () => { const { res } = computeDraft(d); pill.textContent = res.hasLines || res.override != null ? money(res.price, true) : ''; pill.hidden = !pill.textContent; return res; };
  const qrow = (text, sub, on, onclick) => el('button', { type: 'button', class: 'qrow', 'aria-pressed': String(!!on), onclick }, el('i', { class: 'qr-dot', 'aria-hidden': 'true' }), el('span', { class: 'qr-t' }, el('b', { text }), sub ? el('small', { text: sub }) : null));
  let body, q, hint = null, nextOk = true;

  if (stepId === 'who') {
    q = 'Who is this quote for?';
    const box = el('div', { class: 'hq-qw-rows' });
    const pick = (req, job) => { d.request_id = req; d.job_id = job; const r = req && byId(S.requests, req), j = job && byId(S.jobs, job); d.customer_id = (r && r.customer_id) || (j && j.customer_id) || null; d.title = r ? `${r.service || 'Quote'} for ${r.name}` : j ? j.title : ''; go(1); };
    const list = (term) => {
      const t = term.toLowerCase();
      const reqs = S.requests.filter((r) => !['won', 'lost'].includes(r.status) && (!t || (r.name + ' ' + (r.service || '')).toLowerCase().includes(t))).slice(0, t ? 12 : 6);
      const jobs = S.jobs.filter((j) => !['done', 'cancelled'].includes(j.status) && (!t || (j.title + ' ' + jobLine(j)).toLowerCase().includes(t))).slice(0, t ? 12 : 5);
      box.replaceChildren(qrow('Just pricing it', 'Attach it to someone later', !d.request_id && !d.job_id && d.step > 0, () => pick(null, null)),
        ...reqs.map((r) => qrow(r.name, `Request · ${r.service || ''} · ${label(REQ_STATUS, r.status)}`, d.request_id === r.id, () => pick(r.id, null))),
        ...jobs.map((j) => qrow(j.title, `Job · ${jobLine(j)}${j.scheduled_on ? ' · ' + fmtShort.format(parseDay(j.scheduled_on)) : ''}`, d.job_id === j.id, () => pick(null, j.id))));
    };
    const find = el('input', { type: 'search', class: 'qin hq-qw-find', placeholder: 'Search requests and jobs', 'aria-label': 'Search requests and jobs' });
    find.addEventListener('input', () => list(find.value.trim()));
    list('');
    body = [find, box];
    nextOk = false; next.hidden = true;
  } else if (stepId === 'what') {
    q = 'What does the job need?';
    hint = 'Tap everything that applies. You will give an amount for each next.';
    const box = el('div', { class: 'hq-qw-rows grouped' });
    const sel = new Set(d.picked);
    for (const c of S.cats) {
      const rs = rows.filter((r) => r.line.category === c.name);
      if (!rs.length) continue;
      box.append(el('p', { class: 'hq-qw-cat', text: c.name }));
      for (const r of rs) {
        const b = qrow(r.line.name, unitText(r.line.unit), sel.has(r.key), () => {
          if (sel.has(r.key)) { sel.delete(r.key); delete d.qty[r.key]; } else sel.add(r.key);
          d.picked = rows.map((x) => x.key).filter((k) => sel.has(k));
          b.setAttribute('aria-pressed', String(sel.has(r.key)));
          next.disabled = !d.picked.length; count.textContent = d.picked.length ? `${d.picked.length} picked` : '';
          syncPill();
        });
        box.append(b);
      }
    }
    const count = el('span', { class: 'hq-qw-count', text: d.picked.length ? `${d.picked.length} picked` : '' });
    body = [box, count];
    nextOk = d.picked.length > 0;
  } else if (stepId.startsWith('qty:')) {
    const key = stepId.slice(4), r = rowOf(key);
    if (!r) { d.picked = d.picked.filter((k) => k !== key); return viewQuote(); }
    q = r.line.name;
    hint = `How many, ${unitText(r.line.unit)}?`;
    const input = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', class: 'qin hq-qw-num', placeholder: '0', 'aria-label': `${r.line.name}, ${unitText(r.line.unit)}`, value: d.qty[key] ?? '' });
    const live = el('p', { class: 'hq-qw-live' });
    const upd = () => {
      const v = input.value.trim(); if (v === '') delete d.qty[key]; else d.qty[key] = v;
      const res = syncPill(), l = res.lines.find((x) => x.key === key);
      live.textContent = l && l.qty ? `${money(l.price, true)} · ${fmtN(l.mh)} man-hours${l.matBilled ? ' · materials ' + money(l.matBilled, true) : ''}` : 'Type an amount, or 0 to skip it.';
      next.disabled = v === '' || !(Number(v) >= 0);
    };
    input.addEventListener('input', upd);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !next.disabled) { e.preventDefault(); go(d.step + 1); } });
    const note = (byId(S.rates, key) || {}).notes;
    body = [el('div', { class: 'hq-qw-field' }, input, el('span', { class: 'unit', text: unitText(r.line.unit) })), live, note ? el('p', { class: 'hq-qw-tip', text: note }) : null];
    setTimeout(upd, 0);
    nextOk = d.qty[key] != null && d.qty[key] !== '';
  } else if (stepId === 'extras') {
    q = 'Anything else?';
    hint = 'Crew size sets time on site. Bagging adds ' + money(S.settings.bagging_fee) + ' on top.';
    const crewOut = el('b', { text: String(d.crew) });
    const step = (n) => { d.crew = Math.max(1, Math.min(20, d.crew + n)); crewOut.textContent = String(d.crew); };
    const over = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.01', class: 'qin', placeholder: 'Leave blank to use the calculated price', value: d.override, 'aria-label': 'Your price' });
    over.addEventListener('input', () => { d.override = over.value.trim(); syncPill(); });
    const bag = qrow(`Bag the clippings (+${money(S.settings.bagging_fee)})`, 'Kept by the company', d.bagging, () => { d.bagging = !d.bagging; bag.setAttribute('aria-pressed', String(d.bagging)); syncPill(); });
    body = [el('div', { class: 'hq-qw-crew' }, el('span', { text: 'Crew' }), el('button', { type: 'button', class: 'hq-qw-step', 'aria-label': 'One fewer', text: '−', onclick: () => step(-1) }), crewOut, el('button', { type: 'button', class: 'hq-qw-step', 'aria-label': 'One more', text: '+', onclick: () => step(1) }), el('span', { class: 'hq-note', text: 'people' })),
      el('div', { class: 'hq-qw-rows' }, bag),
      el('div', { class: 'hq-qw-field' }, el('label', { class: 'unit', text: 'Your price (optional)' }), over)];
  } else {
    // the answer
    const { res } = computeDraft(d);
    q = res.hasLines || res.override != null ? money(res.price, true) : '$0';
    hint = !res.hasLines && res.override == null ? 'Add at least one amount.' : res.override != null ? `Your price. Calculated: ${money(res.calculated + (d.bagging ? Number(S.settings.bagging_fee) : 0), true)}.` : res.minimumApplied ? `Minimum ${money(res.minimum)} applied${res.mowingOnly ? ' (mowing only)' : ''}; lines add up to ${money(res.totals.sum, true)}.${res.bagging ? ' Bagging +' + money(res.bagging) + '.' : ''}` : `Lines add up to ${money(res.totals.sum, true)}, rounded up to the next ${money(S.settings.round_to)}.${res.bagging ? ' Bagging +' + money(res.bagging) + '.' : ''}`;
    const row = (l, v, em) => [el('dt', { text: l }), el('dd', { class: em ? 'em' : null, text: v })];
    const title = el('input', { type: 'text', class: 'qin', maxlength: '160', placeholder: 'Name this quote', value: d.title, 'aria-label': 'Quote name' });
    title.addEventListener('input', () => { d.title = title.value; });
    const err = el('span', { class: 'hq-err', 'aria-live': 'polite' });
    const r0 = d.request_id && byId(S.requests, d.request_id), j0 = d.job_id && byId(S.jobs, d.job_id);
    const save = el('button', { type: 'button', class: 'hq-btn hq-btn-rust', text: d.id ? 'Save changes' : r0 ? 'Save to ' + r0.name.split(' ')[0] + "'s request" : j0 ? 'Save to the job' : 'Save quote' });
    save.disabled = !(res.hasLines || res.override != null);
    save.addEventListener('click', async () => {
      const { res: rr, st } = computeDraft(d);
      const lines = rr.lines.filter((l) => l.qty !== '' && l.qty != null).map((l) => ({ rate_id: l.rate_id || null, name: l.name, category: l.category, kind: l.kind, unit: l.unit, mh: l.mh, cost: l.cost, markup: l.markup, disposal: l.disposal, labor_rate: l.labor_rate, crew_pct: l.crew_pct, qty: Number(l.qty) }));
      const rowv = { request_id: d.request_id, job_id: d.job_id, customer_id: d.customer_id, title: (d.title || '').trim() || null, crew_size: d.crew, bagging: d.bagging, override_price: rr.override, lines, settings: st,
        price: Math.round(rr.price * 100) / 100, crew_pool: Math.round(rr.pool * 100) / 100, materials_cost: Math.round(rr.materials * 100) / 100, man_hours: Math.round(rr.manHours * 100) / 100, updated_at: new Date().toISOString() };
      if (!d.id) rowv.created_by = S.me && S.me.id;
      save.disabled = true; err.textContent = '';
      try {
        const saved = await write('quotes', rowv, d.id);
        if (d.request_id) { const r = byId(S.requests, d.request_id); await write('quote_requests', { quote_amount: rowv.price, status: r && ['new', 'contacted'].includes(r.status) ? 'quoted' : r && r.status, updated_at: new Date().toISOString() }, d.request_id); }
        if (d.job_id) await write('jobs', { price: rowv.price, quote_id: saved.id, crew_pool: rowv.crew_pool, materials_cost: rowv.materials_cost }, d.job_id);
        const keepStep = d.step; S.draft = draftFromQuote(saved); S.draft.step = keepStep;
        toast(d.request_id ? 'Quote saved to the request' : d.job_id ? 'Quote saved to the job' : 'Quote saved'); render();
      } catch (e) { err.textContent = e.message || 'That did not save.'; save.disabled = false; }
    });
    const used = res.lines.filter((l) => l.qty);
    body = [
      d.snap ? el('p', { class: 'hq-qw-tip' }, 'Priced with the rates saved on this quote. ', el('button', { type: 'button', class: 'hq-qw-back', text: 'Use current rates', onclick: () => { d.snap = null; d.settings = null; render(); toast('Repriced with current rates'); } })) : null,
      el('ul', { class: 'hq-qw-lines' }, ...used.map((l) => el('li', {}, el('button', { type: 'button', class: 'hq-qw-edit', 'aria-label': 'Change ' + l.name, onclick: () => go(quoteSteps(d).indexOf('qty:' + l.key)) }, el('span', {}, l.name, el('small', { text: ` ${fmtN(l.qty, l.qty % 1 ? 2 : 0)} ${unitText(l.unit)}` }))), el('b', { text: money(l.price, true) })))),
      el('dl', { class: 'hq-qw-dl' }, ...row('Labor', money(res.totals.labor, true)), ...row('Materials (with markup)', money(res.totals.matBilled, true)), ...row('Dump fees', money(res.totals.disposal, true)), ...(res.bagging ? row('Bagging', money(res.bagging, true)) : []),
        ...row('Man-hours', fmtN(res.manHours)), ...row('Time on site', `${fmtN(res.onSite)} h with ${d.crew}`), ...row('Crew pay pool', money(res.pool, true), 1), ...row('Crew pay per man-hour', money(res.poolPerMh, true)), ...row('Materials & dump cost', money(res.materials, true)), ...row('Company keeps', money(res.keeps, true), 1)),
      el('div', { class: 'hq-qw-field' }, el('label', { class: 'unit', text: r0 ? 'For ' + r0.name : j0 ? 'For ' + j0.title : 'Not attached' }), title),
      el('div', { class: 'hq-qw-bar' }, save, el('button', { type: 'button', class: 'hq-qw-back', text: 'Change who it is for', onclick: () => go(0) }), d.job_id ? el('button', { type: 'button', class: 'hq-qw-back', text: 'Crew pay', onclick: () => { location.hash = '#/pricing?tab=crew&job=' + d.job_id; } }) : null, err)];
    next.hidden = true;
  }
  next.disabled = !nextOk;
  syncPill();
  const card = el('section', { class: 'hq-qw-card' + (stepId === 'price' ? ' is-price' : ''), 'data-dir': String(d.dir || 1) },
    el('div', { class: 'hq-qw-top' }, el('span', { class: 'k', text: d.id ? 'Saved quote' : 'New quote' }), pill, el('span', { class: 'n', text: `${d.step + 1} of ${steps.length}` })),
    el('div', { class: 'hq-qw-prog', 'aria-hidden': 'true' }, el('i', { style: `transform:scaleX(${((d.step + 1) / steps.length).toFixed(3)})` })),
    el('h2', { class: 'hq-qw-q' + (stepId === 'price' ? ' price' : ''), text: q }), hint ? el('p', { class: 'hq-qw-hint', text: hint }) : null,
    el('div', { class: 'hq-qw-body' }, ...[].concat(body).filter(Boolean)),
    el('div', { class: 'hq-qw-bar' }, next.hidden ? null : next, back, el('button', { type: 'button', class: 'hq-qw-back right', text: 'Start over', onclick: () => { S.draft = blankDraft(); render(); } })));
  return el('div', { class: 'hq-qw' }, card);
}

function viewSavedQuotes() {
  const rows = S.quotes.map((q) => {
    const r = q.request_id && byId(S.requests, q.request_id), j = q.job_id && byId(S.jobs, q.job_id);
    return el('tr', { class: 'click', onclick: () => openQuote({ id: q.id }) },
      el('td', {}, el('p', { class: 'm', text: q.title || 'Untitled quote' }), el('p', { class: 's', text: (q.lines || []).length + ' lines · ' + fmtN(q.man_hours) + ' man-hours' })),
      el('td', {}, el('p', { text: r ? 'Request: ' + r.name : j ? 'Job: ' + jobLine(j) : 'Not attached' })),
      el('td', {}, el('p', { text: fmtShort.format(new Date(q.updated_at)) }), el('p', { class: 's', text: (member(q.created_by) || {}).name || '' })),
      el('td', { class: 'num' }, el('p', { class: 'hq-money', text: money(q.price, true) }), el('p', { class: 's', text: 'Crew ' + money(q.crew_pool, true) })));
  });
  return el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('h2', { text: 'Saved quotes' }), btn('New quote', () => { S.draft = blankDraft(); location.hash = '#/pricing?tab=quote'; }, 'hq-btn-primary', 'plus')),
    table(['Quote', 'For', 'Saved', 'Price'], rows, 'No saved quotes yet. Price a job on the Quote tab and save it.'));
}

// ---------- crew pay ----------
function viewCrewPay(q) {
  const jobs = S.jobs.filter((j) => j.status !== 'cancelled').slice().sort((a, b) => (b.scheduled_on || '').localeCompare(a.scheduled_on || ''));
  const jobId = q.get('job') || (jobs.find((j) => j.crew_pool != null) || {}).id || '';
  const job = jobId && byId(S.jobs, jobId);
  const tierW = (name) => Number((S.tiers.find((t) => t.name === name) || {}).weight) || null;
  const st = { pool: job && job.crew_pool != null ? Number(job.crew_pool) : '', rows: [] };
  if (job && (job.crew_split || []).length) st.rows = job.crew_split.map((p) => ({ member_id: p.member_id, tier: p.tier, hours: p.hours }));
  else if (job && (job.crew || []).length) st.rows = job.crew.map((id) => ({ member_id: id, tier: (member(id) || {}).tier || (S.tiers[0] || {}).name, hours: '' }));
  else st.rows = [{ member_id: '', tier: (S.tiers[0] || {}).name, hours: '' }];

  const pick = el('select', { 'aria-label': 'Job' }, el('option', { value: '', text: 'No job: type a pool' }), ...jobs.slice(0, 400).map((j) => el('option', { value: j.id, selected: j.id === jobId, text: `${jobLine(j)}${j.scheduled_on ? ' · ' + fmtShort.format(parseDay(j.scheduled_on)) : ''}${j.crew_pool != null ? ' · pool ' + money(j.crew_pool, true) : ''}` })));
  pick.addEventListener('change', () => { location.hash = '#/pricing?tab=crew' + (pick.value ? '&job=' + pick.value : '&job='); });
  const pool = el('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: st.pool, 'aria-label': 'Crew pay pool' });
  pool.addEventListener('input', () => { st.pool = pool.value; update(); });
  const tbody = el('tbody');
  const totals = el('p', { class: 'hq-note' });
  function rowEl(p) {
    const who = el('select', { 'aria-label': 'Crew member' }, el('option', { value: '', text: 'Choose' }), ...S.team.map((m) => el('option', { value: m.id, text: m.name, selected: m.id === p.member_id })));
    const tier = el('select', { 'aria-label': 'Tier' }, ...S.tiers.map((t) => el('option', { value: t.name, text: `${t.name} (${Number(t.weight).toFixed(2)})`, selected: t.name === p.tier })));
    const hrs = el('input', { type: 'number', min: '0', step: '0.25', inputmode: 'decimal', value: p.hours ?? '', placeholder: '0', 'aria-label': 'Hours on job' });
    who.addEventListener('change', () => { p.member_id = who.value; const m = member(who.value); if (m && m.tier) { p.tier = m.tier; tier.value = m.tier; } update(); });
    tier.addEventListener('change', () => { p.tier = tier.value; update(); });
    hrs.addEventListener('input', () => { p.hours = hrs.value; update(); });
    const outs = { pay: el('td', { class: 'num hq-money' }), hr: el('td', { class: 'num' }), share: el('td', { class: 'num' }), chk: el('td') };
    const rm = el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Remove', onclick: () => { st.rows.splice(st.rows.indexOf(p), 1); tr.remove(); update(); } }, icon('close'));
    [['pay', 'Pay'], ['hr', 'Per hour'], ['share', 'Share']].forEach(([k, l]) => outs[k].setAttribute('data-label', l));
    const tr = el('tr', {}, el('td', { class: 'who' }, who), el('td', { 'data-label': 'Tier' }, tier), el('td', { 'data-label': 'Hours' }, hrs), outs.pay, outs.hr, outs.share, outs.chk, el('td', { class: 'rm' }, rm));
    outs.chk.className = 'chk';
    p._o = outs;
    return tr;
  }
  st.rows.forEach((p) => tbody.append(rowEl(p)));
  function update() {
    const res = splitPool(Number(st.pool) || 0, st.rows.map((p) => ({ weight: tierW(p.tier), hours: p.hours })), S.settings.min_wage);
    let hours = 0;
    res.forEach((r, i) => {
      const o = st.rows[i]._o; if (!o) return;
      o.pay.textContent = r.pay == null ? '' : money(r.pay, true);
      o.hr.textContent = r.perHour == null ? '' : money(r.perHour, true);
      o.share.textContent = r.share == null ? '' : pctTxt(r.share);
      o.chk.replaceChildren(r.pay == null ? '' : r.belowMin ? tag('lost', 'Below minimum: top up') : tag('won', 'OK'));
      hours += Number(st.rows[i].hours) || 0;
    });
    totals.textContent = `${fmtN(hours)} hours worked · ${money(hours ? (Number(st.pool) || 0) / hours : 0, true)} average an hour · minimum wage check at ${money(S.settings.min_wage, true)}/hr`;
    return res;
  }
  const err = el('span', { class: 'hq-err', 'aria-live': 'polite' });
  const save = btn('Save to job', async () => {
    const res = update();
    const split = st.rows.map((p, i) => ({ member_id: p.member_id || null, name: (member(p.member_id) || {}).name || null, tier: p.tier, weight: tierW(p.tier), hours: Number(p.hours) || 0, pay: Math.round((res[i].pay || 0) * 100) / 100 })).filter((p) => p.member_id && p.hours > 0);
    try { await write('jobs', { crew_pool: st.pool === '' ? null : Number(st.pool), crew_split: split, crew: [...new Set([...(job.crew || []), ...split.map((p) => p.member_id)])] }, job.id); toast('Crew pay saved to the job'); } catch (e) { err.textContent = e.message; }
  }, 'hq-btn-primary');
  save.disabled = !job;
  const quote = job && job.quote_id && byId(S.quotes, job.quote_id);
  const out = [
    el('section', { class: 'hq-card' },
      el('div', { class: 'hq-pr-opts wide' }, el('label', {}, el('span', { text: 'Job' }), pick), el('label', {}, el('span', { text: 'Crew pay pool' }), pool)),
      el('p', { class: 'hq-note', style: 'margin-top:10px', text: quote ? `Pool from the saved quote (${money(quote.price, true)} job). Change it here if the job changed.` : job ? 'This job has no saved quote, so type the pool, or price it first.' : 'Pick a job, or type a pool to try a split.' }),
      el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table hq-pr-crew' }, el('thead', {}, el('tr', {}, ...['Crew member', 'Tier', 'Hours', 'Pay', 'Per hour', 'Share', 'Check', ''].map((h, i) => el('th', { class: i >= 3 && i <= 5 ? 'num' : null, text: h })))), tbody)),
      el('div', { class: 'hq-formbar' }, btn('Add person', () => { const p = { member_id: '', tier: (S.tiers[0] || {}).name, hours: '' }; st.rows.push(p); tbody.append(rowEl(p)); update(); }, '', 'plus'), save, err),
      totals,
      el('p', { class: 'hq-note', text: 'Pay = pool × (tier weight × hours) ÷ everyone’s (tier weight × hours). Each person’s weekly pay ÷ all hours worked must reach minimum wage, or top it up.' })),
  ];
  update();
  return out;
}

// ---------- monthly split ----------
function viewMonthly() {
  const now = new Date();
  const m = S.ui.splitMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const m0 = iso(m), m1 = iso(new Date(m.getFullYear(), m.getMonth() + 1, 1));
  const jobs = doneIn(m0, m1);
  const oh = overhead(S.ohItems, S.ohEquip, S.settings.billable_hours);
  const auto = { revenue: sum(jobs, 'price'), crewPay: sum(jobs, 'crew_pool'), materials: sum(jobs, 'materials_cost'), overhead: oh.total };
  const missing = jobs.filter((j) => j.crew_pool == null || j.materials_cost == null);
  S.ui.splitAdj = S.ui.splitAdj && S.ui.splitAdj.m === m0 ? S.ui.splitAdj : { m: m0 };
  const adj = S.ui.splitAdj;
  const founders = S.team.filter((t) => Number(t.profit_share) > 0);
  const out = el('div');
  const field = (key, label, note) => {
    const i = el('input', { type: 'number', step: '0.01', inputmode: 'decimal', value: adj[key] ?? (Math.round(auto[key] * 100) / 100), 'aria-label': label });
    i.addEventListener('input', () => { adj[key] = i.value === '' ? null : i.value; calc(); });
    return el('label', { class: 'hq-pr-mrow' }, el('span', {}, label, note ? el('small', { text: note }) : null), i);
  };
  const res = el('dl', { class: 'hq-pr-dl big' });
  const fout = el('ul', { class: 'hq-pr-lines' });
  const val = (k) => (adj[k] != null && adj[k] !== '' ? Number(adj[k]) : auto[k]);
  function calc() {
    const r = monthlySplit({ revenue: val('revenue'), crewPay: val('crewPay'), materials: val('materials'), overhead: val('overhead'), keptPct: S.settings.kept_pct, founders: founders.map((f) => ({ name: f.name, share: f.profit_share })) });
    res.replaceChildren(el('dt', { text: 'Profit' }), el('dd', { class: 'em', text: money(r.profit, true) }), el('dt', { text: `Kept in the business (${pctTxt(S.settings.kept_pct)})` }), el('dd', { text: money(r.kept, true) }), el('dt', { text: 'Available to founders' }), el('dd', { class: 'em', text: money(r.available, true) }));
    fout.replaceChildren(...r.founders.map((f) => el('li', {}, el('span', {}, f.name, el('small', { text: ' ' + pctTxt(f.share) })), el('b', { text: money(f.payout, true) }))));
    if (!r.founders.length) fout.append(el('li', {}, el('span', { text: 'Set each founder’s share on the Team page.' })));
  }
  const go = (n) => { S.ui.splitMonth = new Date(m.getFullYear(), m.getMonth() + n, 1); render(); };
  out.append(
    el('div', { class: 'hq-weeknav' }, el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Previous month', onclick: () => go(-1) }, icon('left')), el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Next month', onclick: () => go(1) }, icon('right')), el('b', { text: fmtMonthYear.format(m) })),
    el('div', { class: 'hq-grid2' },
      el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('h2', { text: 'This month' }), btn('Reset to Team HQ figures', () => { S.ui.splitAdj = { m: m0 }; render(); }, 'hq-btn-quiet hq-btn-sm')),
        field('revenue', 'Revenue', `${jobs.length} finished jobs`), field('crewPay', 'Crew pay', 'Saved crew pools'), field('materials', 'Materials & dump fees', 'From saved quotes'), field('overhead', 'Monthly overhead', 'From Rates & settings'),
        missing.length ? el('p', { class: 'hq-note hq-pr-warn', text: `${missing.length} finished job${missing.length > 1 ? 's have' : ' has'} no saved quote, so ${missing.length > 1 ? 'their' : 'its'} crew pay and materials are not counted. Price ${missing.length > 1 ? 'them' : 'it'}, or type the totals above.` }) : null),
      el('section', { class: 'hq-card' }, el('h2', { text: 'Split' }), res, el('h3', { class: 'hq-pr-h3', text: 'Founder payouts' }), fout)));
  calc();
  return out;
}

// ---------- rates & settings ----------
function cell(value, { type = 'number', step = 'any', pctField = false, width, onSave, label }) {
  const i = el('input', { type, step: type === 'number' ? step : null, min: type === 'number' ? '0' : null, inputmode: type === 'number' ? 'decimal' : null, 'aria-label': label, style: width ? `width:${width}` : null, class: 'hq-pr-cell' });
  i.value = value == null ? '' : pctField ? Math.round(Number(value) * 100000) / 1000 : value;
  let last = i.value;
  i.addEventListener('change', async () => {
    if (i.value === last) return;
    let v = type === 'number' ? (i.value === '' ? null : Number(i.value)) : i.value.trim();
    if (type === 'number' && (v == null || !isFinite(v) || v < 0)) { i.value = last; toast('Use a number of 0 or more'); return; }
    if (pctField) v = v / 100;
    i.classList.add('saving');
    try { await onSave(v); last = i.value; i.classList.remove('saving'); i.classList.add('saved'); setTimeout(() => i.classList.remove('saved'), 900); }
    catch (e) { i.classList.remove('saving'); i.value = last; toast('Not saved: ' + e.message); }
  });
  return i;
}
function viewRates() {
  const oh = overhead(S.ohItems, S.ohEquip, S.settings.billable_hours);
  const setS = (k) => async (v) => { await write('business_settings', { [k]: v, updated_at: new Date().toISOString() }, 1); render(); };
  const sRow = (label, k, opts = {}) => el('label', { class: 'hq-pr-mrow' }, el('span', { text: label }), cell(S.settings[k], { ...opts, label, onSave: setS(k) }));
  const settings = el('section', { class: 'hq-card' }, el('h2', { text: 'Settings' }),
    sRow('Minimum job price ($)', 'min_job'), sRow('Mowing-only minimum ($)', 'mowing_minimum'), sRow('Bagging fee, added on top ($)', 'bagging_fee'),
    sRow('Round quotes up to the nearest ($)', 'round_to'), sRow('Default crew size', 'default_crew', { step: '1' }), sRow('Minimum wage check ($/hr)', 'min_wage'),
    sRow('Billable man-hours per month', 'billable_hours'), sRow('Kept in the business (%)', 'kept_pct', { pctField: true }),
    el('p', { class: 'hq-note', text: `Overhead per man-hour: ${money(oh.perMh, true)} (${money(oh.total, true)} a month ÷ ${fmtN(S.settings.billable_hours, 0)} hours).` }));

  const cats = el('section', { class: 'hq-card' }, el('h2', { text: 'Labor rates and crew % by category' }),
    el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table' }, el('thead', {}, el('tr', {}, ...['Category', 'Labor rate ($/man-hr)', 'Crew labor %', 'Crew pay ($/man-hr)', 'Company keeps ($/man-hr, after overhead)'].map((h, i) => el('th', { class: i ? 'num' : null, text: h })))),
      el('tbody', {}, ...S.cats.map((c) => el('tr', {}, el('td', {}, el('p', { class: 'm', text: c.name }), el('p', { class: 's', text: { trip: 'Trips & fees: go with any job', mowing: 'Mowing: mowing-only jobs use the mowing minimum', work: '' }[c.kind] })),
        el('td', { class: 'num' }, cell(c.labor_rate, { label: c.name + ' labor rate', width: '90px', onSave: async (v) => { await write('pricing_categories', { labor_rate: v }, c.name, 'name'); render(); } })),
        el('td', { class: 'num' }, cell(c.crew_pct, { label: c.name + ' crew %', pctField: true, width: '80px', onSave: async (v) => { if (v > 1) throw new Error('100% at most'); await write('pricing_categories', { crew_pct: v }, c.name, 'name'); render(); } })),
        el('td', { class: 'num', text: money(c.labor_rate * c.crew_pct, true) }),
        el('td', { class: 'num', text: money(c.labor_rate - c.labor_rate * c.crew_pct - oh.perMh, true) })))))));

  const rateRows = [];
  for (const c of S.cats) {
    const rs = S.rates.filter((r) => r.category === c.name);
    if (!rs.length) continue;
    rateRows.push(el('tr', { class: 'grp' }, el('td', { colspan: '7', text: c.name })));
    for (const r of rs) {
      const up = (k) => async (v) => { await write('pricing_rates', { [k]: v }, r.id); };
      rateRows.push(el('tr', { style: r.active ? null : 'opacity:.5' },
        el('td', {}, el('button', { type: 'button', class: 'hq-link', text: r.name, onclick: () => rateForm(r) }), el('p', { class: 's', text: r.unit })),
        el('td', { class: 'num' }, cell(r.mh_per_unit, { label: r.name + ' man-hours per unit', width: '78px', onSave: up('mh_per_unit') })),
        el('td', {}, el('p', { class: 's', text: r.material || '–' })),
        el('td', { class: 'num' }, cell(r.material_cost, { label: r.name + ' material cost', width: '78px', onSave: up('material_cost') })),
        el('td', { class: 'num' }, cell(r.markup, { label: r.name + ' markup %', pctField: true, width: '64px', onSave: up('markup') })),
        el('td', { class: 'num' }, cell(r.disposal, { label: r.name + ' disposal per unit', width: '70px', onSave: up('disposal') })),
        el('td', {}, el('p', { class: 's hq-pr-src', text: r.notes || '' }))));
    }
  }
  const rates = el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('div', {}, el('h2', { text: 'Job speeds and material costs' }), el('p', { class: 'hq-note', text: 'A man-hour is one person working one hour. Rows marked ESTIMATE have no published source: replace them with your own times.' })), btn('Add service', () => rateForm({}), '', 'plus')),
    el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table hq-pr-rates' }, el('thead', {}, el('tr', {}, ...['Service', 'Man-hrs per unit', 'Material', 'Cost per unit ($)', 'Markup %', 'Dump per unit ($)', 'Source / notes'].map((h, i) => el('th', { class: [1, 3, 4, 5].includes(i) ? 'num' : null, text: h })))), el('tbody', {}, ...rateRows))));

  const tiers = el('section', { class: 'hq-card' }, el('h2', { text: 'Crew tiers' }),
    el('ul', { class: 'hq-rows' }, ...S.tiers.map((t) => el('li', { class: 'hq-row' }, el('div', { class: 't' }, el('p', { class: 'm', text: t.name }), el('p', { class: 's', text: t.description || '' })),
      el('label', { class: 'hq-note' }, 'Weight ', cell(t.weight, { label: t.name + ' weight', width: '70px', onSave: async (v) => { if (!(v > 0)) throw new Error('above 0'); await write('crew_tiers', { weight: v }, t.name, 'name'); } }))))));

  const ohItems = el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('h2', { text: 'Monthly overhead' }), btn('Add', async () => { const n = prompt('What is the cost? (e.g. Liability insurance)'); if (!n) return; try { await write('overhead_items', { name: n.trim().slice(0, 80), monthly_cost: 0, sort: S.ohItems.length }); render(); } catch (e) { toast(e.message); } }, 'hq-btn-sm', 'plus')),
    el('ul', { class: 'hq-rows' }, ...S.ohItems.map((o) => el('li', { class: 'hq-row' }, el('div', { class: 't' }, el('p', { class: 'm', text: o.name }), o.notes ? el('p', { class: 's', text: o.notes }) : null),
      cell(o.monthly_cost, { label: o.name + ' monthly cost', width: '90px', onSave: async (v) => { await write('overhead_items', { monthly_cost: v }, o.id); render(); } }),
      el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Remove ' + o.name, onclick: async () => { if (!confirm('Remove ' + o.name + '?')) return; try { await remove('overhead_items', o.id); render(); } catch (e) { toast(e.message); } } }, icon('close')))),
      el('li', { class: 'hq-row' }, el('div', { class: 't' }, el('p', { class: 'm', text: 'Equipment replacement fund' }), el('p', { class: 's', text: 'From the equipment list' })), el('b', { class: 'hq-money', text: money(oh.equip, true) })),
      el('li', { class: 'hq-row tot' }, el('div', { class: 't' }, el('p', { class: 'm', text: 'Total monthly overhead' })), el('b', { class: 'hq-money', text: money(oh.total, true) }))));

  const equip = el('section', { class: 'hq-card' }, el('div', { class: 'hq-card-h' }, el('h2', { text: 'Equipment set-aside' }), btn('Add', async () => { const n = prompt('What equipment? (e.g. EGO hedge trimmer)'); if (!n) return; try { await write('overhead_equipment', { name: n.trim().slice(0, 80), cost: 0, life_months: 36, sort: S.ohEquip.length }); render(); } catch (e) { toast(e.message); } }, 'hq-btn-sm', 'plus')),
    el('div', { class: 'hq-tablewrap' }, el('table', { class: 'hq-table' }, el('thead', {}, el('tr', {}, ...['Item', 'Cost ($)', 'Life (months)', 'Monthly ($)', ''].map((h, i) => el('th', { class: i && i < 4 ? 'num' : null, text: h })))),
      el('tbody', {}, ...S.ohEquip.map((e) => el('tr', {}, el('td', { text: e.name }),
        el('td', { class: 'num' }, cell(e.cost, { label: e.name + ' cost', width: '90px', onSave: async (v) => { await write('overhead_equipment', { cost: v }, e.id); render(); } })),
        el('td', { class: 'num' }, cell(e.life_months, { label: e.name + ' life in months', step: '1', width: '70px', onSave: async (v) => { if (!(v >= 1)) throw new Error('at least 1 month'); await write('overhead_equipment', { life_months: Math.round(v) }, e.id); render(); } })),
        el('td', { class: 'num', text: money(Number(e.cost) / Number(e.life_months), true) }),
        el('td', {}, el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Remove ' + e.name, onclick: async () => { if (!confirm('Remove ' + e.name + '?')) return; try { await remove('overhead_equipment', e.id); render(); } catch (x) { toast(x.message); } } }, icon('close')))))))));

  return [el('div', { class: 'hq-grid2' }, settings, el('div', { class: 'hq-stack' }, tiers)), cats, rates, el('div', { class: 'hq-grid2' }, ohItems, equip)];
}
function rateForm(r) {
  drawer(r.id ? r.name : 'Add a service', form([
    { name: 'name', label: 'Service', required: true, value: r.name },
    { name: 'category', label: 'Category', type: 'select', options: S.cats.map((c) => [c.name, c.name]), value: r.category || (S.cats[1] || S.cats[0] || {}).name, col: 1 },
    { name: 'unit', label: 'Unit (what to measure)', required: true, value: r.unit, placeholder: 'e.g. per 100 sq ft', col: 1 },
    { name: 'mh_per_unit', label: 'Man-hours per unit', type: 'number', step: 'any', min: '0', value: r.mh_per_unit ?? 0, col: 1 },
    { name: 'material', label: 'Material', value: r.material, placeholder: 'Leave blank if none', col: 1 },
    { name: 'material_cost', label: 'Material cost per unit ($)', type: 'money', value: r.material_cost ?? 0, col: 1 },
    { name: 'markup', label: 'Material markup (%)', type: 'number', step: 'any', min: '0', value: r.markup != null ? Math.round(r.markup * 100000) / 1000 : 0, col: 1 },
    { name: 'disposal', label: 'Dump fee per unit ($)', type: 'money', value: r.disposal ?? 0, col: 1 },
    { name: 'active', label: 'Active', type: 'checkbox', text: 'Show on the Quote tab', value: r.id ? r.active : true, col: 1 },
    { name: 'notes', label: 'Source / notes', type: 'textarea', max: 600, value: r.notes },
  ], {
    submit: r.id ? 'Save' : 'Add service',
    onSave: async (v) => { for (const k of ['mh_per_unit', 'material_cost', 'markup', 'disposal']) v[k] = Number(v[k]) || 0; v.markup = v.markup / 100; if (!r.id) v.sort = S.rates.length; await write('pricing_rates', v, r.id); toast(r.id ? 'Saved' : 'Service added'); },
    onDelete: r.id ? () => remove('pricing_rates', r.id) : null, deleteLabel: 'Delete service',
  }), 'Pricing');
}

function viewFinance() {
  const now = new Date();
  const m = S.ui.finMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const m0 = iso(m), m1 = iso(new Date(m.getFullYear(), m.getMonth() + 1, 1));
  const rev = doneIn(m0, m1), exp = S.expenses.filter((x) => x.spent_on >= m0 && x.spent_on < m1 && ['approved', 'paid'].includes(x.status));
  const revenue = sum(rev, 'price'), spend = sum(exp, 'amount');
  const unpaid = S.jobs.filter((j) => j.status === 'done' && !j.paid);
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)).map((d) => {
    const a = iso(d), b = iso(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    return { label: fmtMonth.format(d), n: sum(doneIn(a, b), 'price'), e: sum(S.expenses.filter((x) => x.spent_on >= a && x.spent_on < b && ['approved', 'paid'].includes(x.status)), 'amount') };
  });
  const go = (n) => { S.ui.finMonth = new Date(m.getFullYear(), m.getMonth() + n, 1); render(); };
  return [
    head('Money', 'Finance', 'Money in from finished jobs, money out from approved expenses.'),
    el('div', { class: 'hq-weeknav' }, el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Previous month', onclick: () => go(-1) }, icon('left')), el('button', { type: 'button', class: 'hq-iconbtn', 'aria-label': 'Next month', onclick: () => go(1) }, icon('right')), el('b', { text: fmtMonthYear.format(m) })),
    kpis(['Revenue', money(revenue), rev.length + ' jobs done'], ['Expenses', money(spend, true), exp.length + ' approved'], ['Profit', money(revenue - spend, true), revenue ? Math.round(((revenue - spend) / revenue) * 100) + '% margin' : null], ['Waiting on payment', money(sum(unpaid, 'price')), unpaid.length + ' jobs, all months', unpaid.length > 0]),
    el('div', { class: 'hq-grid-7-5' },
      card('Last 12 months', 'Revenue and expenses', null, barChart(months, { keys: ['n', 'e'], money: true, min: 100, label: 'Revenue and expenses by month' }), el('div', { class: 'hq-legend' }, el('span', {}, el('i', { style: 'background:var(--moss)' }), 'Revenue'), el('span', {}, el('i', { style: 'background:var(--clay)' }), 'Expenses'))),
      card('Collect', 'Unpaid jobs', null, unpaid.length ? el('ul', { class: 'hq-rows' }, ...unpaid.map((j) => el('li', { class: 'hq-row' }, el('div', { class: 't' }, el('p', { class: 'm', text: jobLine(j) }), el('p', { class: 's', text: j.scheduled_on ? fmtShort.format(parseDay(j.scheduled_on)) : '' })), el('span', { class: 'hq-money', text: money(j.price) }),
        el('button', { type: 'button', class: 'hq-btn hq-btn-sm', text: 'Mark paid', onclick: async () => { try { await write('jobs', { paid: true }, j.id); toast('Marked paid'); render(); } catch (e) { toast(e.message); } } })))) : el('p', { class: 'hq-empty', text: 'Everything is paid.' }))),
    el('div', { class: 'hq-grid2' },
      card(fmtMonthYear.format(m), 'Revenue by service', null, (() => { const mm = new Map(); rev.forEach((j) => { const k = (service(j.service_id) || {}).name || 'Other'; mm.set(k, (mm.get(k) || 0) + (Number(j.price) || 0)); }); return barList([...mm].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, money(v)]), revenue, 'No finished jobs this month.'); })()),
      card(fmtMonthYear.format(m), 'Expenses by category', null, barList(EXP_CATS.map((c) => [cap(c), sum(exp.filter((x) => x.category === c), 'amount')]).filter((r) => r[1]).map(([k, v]) => [k, v, money(v, true)]), spend, 'No approved expenses this month.', true))),
  ];
}

function viewAnalytics() {
  const now = Date.now(), d30 = now - 30 * DAY;
  const weeks = Array.from({ length: 12 }, (_, i) => ({ t: monday(new Date(now)).getTime() - (11 - i) * 7 * DAY, n: 0 }));
  S.requests.forEach((r) => { const w = weeks.find((x) => x.t === monday(new Date(r.created_at)).getTime()); if (w) w.n++; });
  const v30 = S.visits.filter((v) => new Date(v.created_at) > d30), sess = v30.filter((v) => v.new_session);
  const pages = new Map(); v30.forEach((v) => { const p = { '/': 'Home', '/index.html': 'Home', '/work.html': 'Our work', '/work': 'Our work', '/services.html': 'Services', '/services': 'Services' }[v.path] || v.path; pages.set(p, (pages.get(p) || 0) + 1); });
  const dev = { mobile: 0, desktop: 0, tablet: 0 }; sess.forEach((v) => { dev[v.device] = (dev[v.device] || 0) + 1; });
  const svc = new Map(); S.requests.forEach((r) => svc.set(r.service, (svc.get(r.service) || 0) + 1));
  const st = REQ_STATUS.map(([k, l]) => [l, S.requests.filter((r) => r.status === k).length]);
  return [
    head('Money', 'Analytics', 'Requests and website visits over time. Visits are counted without cookies.'),
    kpis(['Requests, 7 days', S.requests.filter((r) => now - new Date(r.created_at) < 7 * DAY).length], ['Requests, 30 days', S.requests.filter((r) => new Date(r.created_at) > d30).length], ['Visits, 30 days', sess.length, v30.length + ' page views'], ['Jobs won, all time', S.requests.filter((r) => r.status === 'won').length]),
    el('div', { class: 'hq-grid2' }, card('Last 12 weeks', 'Requests per week', null, barChart(weeks.map((w) => ({ label: fmtShort.format(new Date(w.t)), n: w.n })), { label: 'Requests per week' })),
      card('Last 30 days', 'Most viewed pages', null, barList([...pages].sort((a, b) => b[1] - a[1]).slice(0, 6), v30.length, 'No page views yet.'))),
    el('div', { class: 'hq-grid3' }, card('All time', 'What people ask for', null, barList([...svc].sort((a, b) => b[1] - a[1]), S.requests.length, 'No requests yet.')),
      card('All time', 'Where requests stand', null, barList(st, S.requests.length, 'No requests yet.')),
      card('Last 30 days', 'Devices', null, barList([['Phone', dev.mobile], ['Computer', dev.desktop], ['Tablet', dev.tablet]], sess.length, 'No visits yet.'))),
  ];
}

function viewSearch(term) {
  const q = term.toLowerCase();
  const hit = (...v) => v.some((x) => x && String(x).toLowerCase().includes(q));
  const cs = S.customers.filter((c) => hit(c.name, c.phone, c.email, c.address)).slice(0, 12);
  const rs = S.requests.filter((r) => hit(r.name, r.phone, r.email, r.address, r.notes)).slice(0, 12);
  const js = S.jobs.filter((j) => hit(j.title, j.address, j.notes, (customer(j.customer_id) || {}).name)).slice(0, 12);
  const row = (a, b, fn) => el('li', { class: 'hq-row', style: 'cursor:pointer', onclick: fn }, el('div', { class: 't' }, el('p', { class: 'm', text: a }), el('p', { class: 's', text: b })));
  return [
    head('Search', `“${term}”`, `${cs.length + rs.length + js.length} results`),
    el('div', { class: 'hq-grid3' },
      card(null, 'Customers', null, cs.length ? el('ul', { class: 'hq-rows' }, ...cs.map((c) => row(c.name, [c.phone, c.address].filter(Boolean).join(' · '), () => { location.hash = '#/customers?id=' + c.id; }))) : el('p', { class: 'hq-empty', text: 'None' })),
      card(null, 'Requests', null, rs.length ? el('ul', { class: 'hq-rows' }, ...rs.map((r) => row(r.name, r.service + ' · ' + label(REQ_STATUS, r.status), () => requestForm(r)))) : el('p', { class: 'hq-empty', text: 'None' })),
      card(null, 'Jobs', null, js.length ? el('ul', { class: 'hq-rows' }, ...js.map((j) => row(j.title, jobLine(j) + (j.scheduled_on ? ' · ' + fmtShort.format(parseDay(j.scheduled_on)) : ''), () => jobForm(j)))) : el('p', { class: 'hq-empty', text: 'None' }))),
  ];
}

// ---------- start ----------
async function route(session) {
  S.session = session;
  if (!session) { renderSignIn(); return; }
  $('#root').replaceChildren(el('p', { style: 'padding:120px 24px;text-align:center', text: 'Loading Team HQ…' }));
  const { data: ok } = await db.rpc('is_admin');
  if (!ok) { await db.auth.signOut(); renderSignIn('That account is not on the team.'); return; }
  try { await loadAll(); } catch (e) { $('#root').replaceChildren(el('p', { style: 'padding:120px 24px;text-align:center', text: 'Could not load Team HQ: ' + e.message })); return; }
  S.me = S.team.find((m) => m.login_email === (session.user.email || '').toLowerCase()) || null;
  buildShell();
  render();
}
let routedFor = undefined;
// Supabase calls must not run inside this callback (they can deadlock), so route on the next tick.
db.auth.onAuthStateChange((event, session) => {
  const id = session ? session.user.id : null;
  if (id === routedFor && event !== 'SIGNED_OUT') return; // token refreshes do not rebuild the page
  routedFor = id;
  setTimeout(() => route(session), 0);
});
window.addEventListener('hashchange', () => { if (S.me) { closeDrawer(); render(); } });
window.addEventListener('resize', () => { if (S.me) updateChrome(currentRoute().id); });
// refresh data when the tab comes back after a while
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.me && Date.now() - S.loadedAt > 5 * 60000) refresh(); });
