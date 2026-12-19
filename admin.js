// Apali admin dashboard.
// Sign-in is the owner code (checked server-side by the admin-login edge function), which becomes a
// Supabase Auth session. The database only returns data to emails on public.admin_users (row level
// security), so this page shows nothing to anyone else. Reached only at /admin: never link to it.
// Everything from visitors (names, notes, pages) is written with textContent, never as HTML.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

window.__apaliAdminStarted = true;

const SUPABASE_URL = 'https://uarusgwawweptxloavqb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MG81K0KJ-y_zMZSD24x5Dw_N-nzYNcF';
const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });

const STATUSES = [
  ['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost'],
];
const SERVICES = ['A new garden', 'Stone paths or patios', 'Mowing and care', 'Fall cleanup', 'Something else'];
const DAY = 86400000;

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k !== null && k !== undefined) n.append(k);
  return n;
};
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
const fmtDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');

const views = ['v-signin', 'v-denied', 'v-loading', 'v-dash'];
function show(id) { views.forEach((v) => { $('#' + v).hidden = v !== id; }); }

const state = { rows: [], visits: [], filter: 'all', q: '' };

// ---------- sign in ----------
// The owner code is checked by the admin-login edge function (bcrypt hash in the database, lockout
// after 5 wrong tries). A right code returns a one-time token that becomes a normal Supabase session,
// so row level security on admin_users still decides what this page can read.
const LOGIN_URL = SUPABASE_URL + '/functions/v1/admin-login';
const siCode = $('#si-code');
const siSend = $('#si-send');
const siMsg = $('#si-msg');
let signingIn = false;
siCode.addEventListener('input', () => {
  siCode.value = siCode.value.replace(/\D/g, '').slice(0, 8);
  siSend.disabled = signingIn || siCode.value.length < 4;
  if (siCode.value.length === 4 && !signingIn) $('#signin-form').requestSubmit();
});
$('#signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (signingIn || siCode.value.length < 4) return;
  signingIn = true; siSend.disabled = true; siMsg.textContent = 'Checking…';
  try {
    const res = await fetch(LOGIN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: siCode.value }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token_hash) {
      siMsg.textContent = data.error || 'That did not go through. Try again.';
      siCode.value = '';
      if (!data.locked) siCode.focus();
      return;
    }
    let { error } = await db.auth.verifyOtp({ token_hash: data.token_hash, type: 'email' });
    if (error) ({ error } = await db.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' }));
    if (error) { siMsg.textContent = 'That did not go through: ' + error.message; return; }
    siMsg.textContent = '';
    siCode.value = '';
  } catch (err) {
    siMsg.textContent = 'Could not reach the server. Check your connection and try again.';
  } finally {
    signingIn = false; siSend.disabled = siCode.value.length < 4;
  }
});
$('#sign-out').addEventListener('click', async () => { await db.auth.signOut(); location.replace(location.pathname); });
$('#refresh').addEventListener('click', () => load());

async function route(session) {
  if (!session) { $('#who').hidden = true; show('v-signin'); setTimeout(() => siCode.focus(), 50); return; }
  $('#who').hidden = false;
  $('#who-email').textContent = session.user.email;
  const { data: ok } = await db.rpc('is_admin');
  if (!ok) { show('v-denied'); return; }
  show('v-loading');
  await load();
}

// ---------- data ----------
async function load() {
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  const [req, vis] = await Promise.all([
    db.from('quote_requests').select('id, created_at, service, name, email, phone, source_page, status, notes, text_sent, email_sent').order('created_at', { ascending: false }).limit(2000),
    db.from('page_views').select('created_at, path, referrer_host, device, new_session').gte('created_at', since).order('created_at', { ascending: false }).limit(50000),
  ]);
  if (req.error || vis.error) {
    $('#v-loading').textContent = 'Could not load data: ' + (req.error || vis.error).message;
    show('v-loading');
    return;
  }
  render({ rows: req.data, visits: vis.data, now: Date.now() });
}

// ---------- render ----------
function render({ rows, visits, now }) {
  state.rows = rows;
  state.visits = visits;
  const ago = (d) => now - new Date(d).getTime();
  const r7 = rows.filter((r) => ago(r.created_at) < 7 * DAY).length;
  const r30 = rows.filter((r) => ago(r.created_at) < 30 * DAY).length;
  const prev30 = rows.filter((r) => ago(r.created_at) >= 30 * DAY && ago(r.created_at) < 60 * DAY).length;
  const v30 = visits.filter((v) => ago(v.created_at) < 30 * DAY);
  const sessions30 = v30.filter((v) => v.new_session).length;
  const waiting = rows.filter((r) => r.status === 'new').length;
  const won = rows.filter((r) => r.status === 'won').length;
  const lost = rows.filter((r) => r.status === 'lost').length;

  $('#updated').textContent = 'Updated ' + fmtDate.format(new Date(now));

  // alerts not configured: the last few requests went out with neither a text nor an email
  const recent = rows.slice(0, 3);
  $('#alert-off').hidden = !(recent.length && recent.every((r) => !r.text_sent && !r.email_sent));

  const kpi = (label, value, note) => el('div', { class: 'adm-kpi' }, el('p', { class: 'adm-kpi-v', text: String(value) }), el('p', { class: 'adm-kpi-l', text: label }), note ? el('p', { class: 'adm-note', text: note }) : null);
  $('#kpis').replaceChildren(
    kpi('Waiting for a reply', waiting, waiting ? 'Status still "New"' : 'All caught up'),
    kpi('Requests, last 7 days', r7),
    kpi('Requests, last 30 days', r30, 'Previous 30 days: ' + prev30),
    kpi('Visits, last 30 days', sessions30, v30.length + ' page views'),
    kpi('Visits that asked for a quote', pct(r30, sessions30), 'Last 30 days'),
    kpi('Jobs won', won, won + lost ? 'Win rate ' + pct(won, won + lost) + ' of decided' : 'Mark requests Won or Lost'),
  );

  // requests per week, last 12 weeks (weeks start Monday)
  const monday = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  const thisWeek = monday(now);
  const weeks = Array.from({ length: 12 }, (_, i) => ({ t: thisWeek - (11 - i) * 7 * DAY, n: 0 }));
  rows.forEach((r) => { const w = weeks.find((x) => x.t === monday(r.created_at)); if (w) w.n++; });
  bars($('#chart-weeks'), weeks.map((w) => ({ label: fmtDay.format(new Date(w.t)), n: w.n })));

  // visits per day, last 30 days
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 30 }, (_, i) => ({ t: today.getTime() - (29 - i) * DAY, n: 0 }));
  visits.forEach((v) => { if (!v.new_session) return; const d = new Date(v.created_at); d.setHours(0, 0, 0, 0); const x = days.find((y) => y.t === d.getTime()); if (x) x.n++; });
  line($('#chart-days'), days.map((d) => ({ label: fmtDay.format(new Date(d.t)), n: d.n })));

  // breakdowns
  const count = (list, key) => list.reduce((m, x) => { const k = key(x); m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
  const svc = count(rows, (r) => r.service);
  list($('#b-service'), SERVICES.map((s) => [s, svc.get(s) || 0]), rows.length);
  const st = count(rows, (r) => r.status);
  list($('#b-status'), STATUSES.map(([k, l]) => [l, st.get(k) || 0]), rows.length);
  const how = count(rows, (r) => (r.email && r.phone ? 'Both' : r.phone ? 'Phone' : 'Email'));
  list($('#b-contact'), ['Phone', 'Email', 'Both'].map((k) => [k, how.get(k) || 0]), rows.length);
  const sess = v30.filter((v) => v.new_session);
  const ref = [...count(sess, (v) => v.referrer_host || 'Direct or typed in')].sort((a, b) => b[1] - a[1]).slice(0, 6);
  list($('#b-ref'), ref, sess.length, 'No visits counted yet. Counting starts once the site is live.');
  const pages = [...count(v30, (v) => v.path)].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p, n]) => [pageName(p), n]);
  list($('#b-pages'), pages, v30.length, 'No page views yet.');
  const dev = count(sess, (v) => v.device);
  list($('#b-device'), [['Phone', dev.get('mobile') || 0], ['Computer', dev.get('desktop') || 0], ['Tablet', dev.get('tablet') || 0]], sess.length, 'No visits yet.');

  chips();
  table();
  show('v-dash');
}

function pageName(p) {
  if (p === '/' || p === '/index.html') return 'Home';
  if (p === '/work.html' || p === '/work') return 'Our work';
  return p;
}

function list(box, items, total, empty) {
  if (!total && empty) { box.replaceChildren(el('p', { class: 'adm-note', text: empty })); return; }
  const max = Math.max(1, ...items.map((i) => i[1]));
  box.replaceChildren(el('ul', { class: 'adm-bars' }, ...items.map(([label, n]) =>
    el('li', {},
      el('span', { class: 'adm-bl', text: label }),
      el('span', { class: 'adm-bn', text: String(n) + (total ? ' · ' + pct(n, total) : '') }),
      el('span', { class: 'adm-bt', 'aria-hidden': 'true' }, el('span', { class: 'adm-bf', style: 'transform: scaleX(' + (n / max).toFixed(3) + ')' }))))));
}

function bars(box, data) {
  const W = 600, H = 200, P = 28, max = Math.max(4, ...data.map((d) => d.n));
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H + 24}`, role: 'img', 'aria-label': data.map((d) => `${d.label}: ${d.n}`).join(', ') });
  const bw = (W - P) / data.length;
  [0, 0.5, 1].forEach((f) => {
    const y = H - f * (H - 16);
    s.append(svgEl('line', { x1: P, x2: W, y1: y, y2: y, class: 'adm-gl' }));
    s.append(Object.assign(svgEl('text', { x: P - 6, y: y + 4, 'text-anchor': 'end', class: 'adm-ax' }), { textContent: String(Math.round(f * max)) }));
  });
  data.forEach((d, i) => {
    const h = (d.n / max) * (H - 16);
    const x = P + i * bw + bw * 0.18;
    const r = svgEl('rect', { x, y: H - h, width: bw * 0.64, height: Math.max(h, d.n ? 2 : 0), rx: 4, class: 'adm-bar' });
    r.append(Object.assign(svgEl('title'), { textContent: `Week of ${d.label}: ${d.n}` }));
    s.append(r);
    if (i % 2 === 1 || i === data.length - 1) s.append(Object.assign(svgEl('text', { x: x + bw * 0.32, y: H + 18, 'text-anchor': 'middle', class: 'adm-ax' }), { textContent: d.label }));
  });
  box.replaceChildren(s);
}

function line(box, data) {
  const W = 600, H = 200, P = 28, max = Math.max(4, ...data.map((d) => d.n));
  const s = svgEl('svg', { viewBox: `0 0 ${W} ${H + 24}`, role: 'img', 'aria-label': 'Visits per day: ' + data.map((d) => `${d.label} ${d.n}`).join(', ') });
  const x = (i) => P + (i / (data.length - 1)) * (W - P - 6);
  const y = (n) => H - (n / max) * (H - 16);
  [0, 0.5, 1].forEach((f) => {
    const yy = H - f * (H - 16);
    s.append(svgEl('line', { x1: P, x2: W, y1: yy, y2: yy, class: 'adm-gl' }));
    s.append(Object.assign(svgEl('text', { x: P - 6, y: yy + 4, 'text-anchor': 'end', class: 'adm-ax' }), { textContent: String(Math.round(f * max)) }));
  });
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.n).toFixed(1)}`);
  s.append(svgEl('path', { d: `M${x(0)},${H} L${pts.join(' L')} L${x(data.length - 1)},${H} Z`, class: 'adm-area' }));
  s.append(svgEl('path', { d: `M${pts.join(' L')}`, class: 'adm-line' }));
  [0, 14, 29].forEach((i) => s.append(Object.assign(svgEl('text', { x: x(i), y: H + 18, 'text-anchor': i === 0 ? 'start' : i === 29 ? 'end' : 'middle', class: 'adm-ax' }), { textContent: data[i].label })));
  box.replaceChildren(s);
}

// ---------- requests table ----------
function chips() {
  const counts = state.rows.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  const all = [['all', 'All', state.rows.length], ...STATUSES.map(([k, l]) => [k, l, counts[k] || 0])];
  $('#status-chips').replaceChildren(...all.map(([k, l, n]) => el('button', {
    type: 'button', class: 'skb adm-chip', 'aria-pressed': String(state.filter === k), text: `${l} ${n}`,
    onclick: () => { state.filter = k; chips(); table(); },
  })));
}

function visibleRows() {
  const q = state.q.toLowerCase();
  return state.rows.filter((r) => (state.filter === 'all' || r.status === state.filter)
    && (!q || [r.name, r.email, r.phone, r.notes, r.service].some((v) => v && v.toLowerCase().includes(q))));
}

function table() {
  const rows = visibleRows();
  $('#rows-empty').hidden = rows.length > 0;
  $('#rows').replaceChildren(...rows.map((r) => {
    const contact = el('div', { class: 'adm-contact' },
      r.phone ? el('a', { href: 'tel:' + r.phone, class: 'ul', text: r.phone }) : null,
      r.email ? el('a', { href: 'mailto:' + r.email, class: 'ul', text: r.email }) : null);
    const sel = el('select', { class: 'adm-select', 'aria-label': 'Status for ' + r.name, 'data-status': r.status },
      ...STATUSES.map(([k, l]) => el('option', { value: k, text: l, selected: r.status === k })));
    sel.addEventListener('change', () => save(r, { status: sel.value }, sel));
    const notes = el('textarea', { class: 'adm-notes', rows: '2', maxlength: '2000', placeholder: 'Add a note', 'aria-label': 'Notes for ' + r.name });
    notes.value = r.notes || '';
    notes.addEventListener('change', () => save(r, { notes: notes.value.trim() || null }, notes));
    const sent = (ok, what) => el('span', { class: 'adm-dot' + (ok ? ' on' : ''), title: what + (ok ? ' sent' : ' not sent'), text: what[0] });
    return el('tr', {},
      el('td', { class: 'adm-when', text: fmtDate.format(new Date(r.created_at)) }),
      el('td', { class: 'adm-name', text: r.name }),
      el('td', { text: r.service }),
      el('td', {}, contact),
      el('td', {}, sel),
      el('td', {}, notes),
      el('td', { class: 'adm-sent' }, sent(r.text_sent, 'Text'), sent(r.email_sent, 'Email')));
  }));
}

async function save(row, patch, field) {
  field.classList.remove('saved', 'failed');
  const { error } = await db.from('quote_requests').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', row.id);
  if (error) { field.classList.add('failed'); field.title = 'Not saved: ' + error.message; return; }
  Object.assign(row, patch);
  field.classList.add('saved');
  field.title = 'Saved';
  if (patch.status) { field.dataset.status = patch.status; render({ rows: state.rows, visits: state.visits, now: Date.now() }); }
}

$('#q-search').addEventListener('input', (e) => { state.q = e.target.value.trim(); table(); });

$('#export').addEventListener('click', () => {
  // Cells starting with = + - @ are prefixed so spreadsheets never run them as formulas.
  const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const head = ['Received', 'Name', 'Service', 'Phone', 'Email', 'Status', 'Notes', 'Text sent', 'Email sent', 'Page'];
  const lines = [head.map(cell).join(',')].concat(visibleRows().map((r) => [
    new Date(r.created_at).toISOString(), r.name, r.service, r.phone, r.email, r.status, r.notes, r.text_sent, r.email_sent, r.source_page,
  ].map(cell).join(',')));
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  el('a', { href: url, download: 'apali-quote-requests-' + new Date().toISOString().slice(0, 10) + '.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ---------- start ----------
// Supabase calls must not run inside this callback (they can deadlock), so route on the next tick.
db.auth.onAuthStateChange((_event, session) => { setTimeout(() => route(session), 0); });

// Local testing only: lets the dashboard be drawn from data passed in by hand.
if (location.hostname === 'localhost') window.__apaliRender = (data) => render({ now: Date.now(), ...data });
