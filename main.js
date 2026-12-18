// Apali Landscaping site script
// 1. The sun mark turns as you scroll and switches colour with the section under it.
// 2. Clicking the mark spins it and scrolls back to the top.
// 3. The quote form: one question at a time, then the letter is stamped and flies to the mark.

(function () {
  'use strict';

  // Supabase edge function that saves the request and texts/emails Aidan.
  var QUOTE_ENDPOINT = 'https://uarusgwawweptxloavqb.supabase.co/functions/v1/submit-quote';
  var TURN_SPEED = 0.12; // degrees of rotation per pixel scrolled

  var rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var still = function () { return !!(rm && rm.matches); };
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // ---------- mark: turn on scroll, change tone ----------
  var mark = $('.mark');
  var turn = $('.mk-turn');
  var toned = $$('[data-tone]');
  var tone = 'cream';
  var ticking = false;

  function frame() {
    ticking = false;
    var y = window.scrollY || document.documentElement.scrollTop || 0;
    if (turn) turn.style.transform = still() ? '' : 'rotate(' + (y * TURN_SPEED).toFixed(2) + 'deg)';
    if (!mark) return;
    var r = mark.getBoundingClientRect();
    var next = 'cream';
    var els = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    for (var i = 0; i < els.length; i++) {
      var sec = els[i].closest && els[i].closest('[data-logo]');
      if (sec) { next = sec.getAttribute('data-logo') === 'dark' ? 'rust' : 'cream'; break; }
    }
    if (next !== tone) {
      tone = next;
      toned.forEach(function (el) { el.setAttribute('data-tone', tone); });
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  if (rm && rm.addEventListener) rm.addEventListener('change', onScroll);
  frame();

  function spinMark(turns) {
    var spin = $('.mark .mk-spin');
    if (spin && spin.animate && !still()) {
      spin.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + 360 * turns + 'deg)' }],
        { duration: 1200, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
  }

  // Top bar links land with the middle of the section in the middle of the screen.
  function scrollToMiddle(el) {
    var r = el.getBoundingClientRect();
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var y = window.scrollY + r.top + r.height / 2 - window.innerHeight / 2;
    window.scrollTo({ top: Math.max(0, Math.min(max, y)), behavior: still() ? 'auto' : 'smooth' });
  }

  document.addEventListener('click', function (e) {
    var menuLink = e.target.closest && e.target.closest('.mnav a');
    if (menuLink) { var d = menuLink.closest('details'); if (d) d.removeAttribute('open'); }
    var barLink = e.target.closest && e.target.closest('.navpill a, .mnav a');
    if (barLink) {
      var id = (barLink.getAttribute('href') || '').slice(1);
      var target = id && document.getElementById(id);
      if (target) {
        e.preventDefault();
        scrollToMiddle(target);
        if (history.replaceState) history.replaceState(null, '', '#' + id);
      }
      return;
    }
    var m = e.target.closest && e.target.closest('.mark');
    if (!m) return;
    e.preventDefault();
    spinMark(2);
    window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  });

  // ---------- quote form ----------
  var stage = $('#quote .qstage');
  if (!stage) return;
  var steps = {};
  $$('.qstep', stage).forEach(function (el) { steps[el.getAttribute('data-step')] = el; });
  var progress = $('#q-progress');
  var nameIn = $('#q-name'), emailIn = $('#q-email'), phoneIn = $('#q-phone'), hp = $('#q-hp');
  var nextBtn = $('#q-next'), sendBtn = $('#q-send'), errorEl = $('#q-error');
  var state = { step: 1, service: '', sending: false, leaving: false };

  var emailOk = function () { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailIn.value.trim()); };
  var phoneOk = function () {
    var d = phoneIn.value.replace(/\D/g, '');
    return d.length === 10 || (d.length === 11 && d[0] === '1');
  };
  function refresh() {
    nextBtn.disabled = !nameIn.value.trim();
    sendBtn.disabled = state.sending || !(emailOk() || phoneOk());
  }

  function show(n) {
    Object.keys(steps).forEach(function (k) { steps[k].hidden = String(n) !== k; });
    state.step = n;
    progress.textContent = n < 4 ? n + ' of 3' : 'Sent';
    errorEl.textContent = '';
    var focusEl = n === 2 ? nameIn : n === 3 ? emailIn : null;
    if (focusEl) setTimeout(function () { focusEl.focus({ preventScroll: true }); }, 60);
  }
  function go(n) {
    if (state.leaving) return;
    if (still()) { show(n); return; }
    state.leaving = true;
    stage.classList.add('out');
    setTimeout(function () { stage.classList.remove('out'); state.leaving = false; show(n); }, 280);
  }

  $$('[data-service]', stage).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.service = btn.getAttribute('data-service');
      $$('[data-service]', stage).forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      go(2);
    });
  });
  $$('[data-back]', stage).forEach(function (b) {
    b.addEventListener('click', function () { go(Math.max(1, state.step - 1)); });
  });
  [nameIn, emailIn, phoneIn].forEach(function (el) { el.addEventListener('input', refresh); });

  steps['2'].addEventListener('submit', function (e) { e.preventDefault(); if (nameIn.value.trim()) go(3); });
  nextBtn.addEventListener('click', function () { if (nameIn.value.trim()) go(3); });
  steps['3'].addEventListener('submit', function (e) { e.preventDefault(); send(); });
  sendBtn.addEventListener('click', send);

  function send() {
    if (state.sending || !(emailOk() || phoneOk())) return;
    state.sending = true; refresh();
    errorEl.textContent = '';
    var payload = {
      service: state.service,
      name: nameIn.value.trim(),
      email: emailOk() ? emailIn.value.trim() : '',
      phone: phoneOk() ? phoneIn.value.trim() : '',
      website: hp ? hp.value : '',
      page: location.hostname + location.pathname
    };
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    fetch(QUOTE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          clearTimeout(timer);
          if (!res.ok) throw new Error(data.error || '');
        });
      })
      .then(function () {
        flyLetter(function () {
          state.sending = false;
          var first = payload.name.split(/\s+/)[0];
          $('#q-thanks').textContent = first ? 'Thanks, ' + first + '. Your request is on its way.' : 'Thanks. Your request is on its way.';
          show(4);
        });
      })
      .catch(function (err) {
        clearTimeout(timer);
        state.sending = false; refresh();
        errorEl.textContent = (err && err.message) || 'That did not go through. Please call or text 404-213-5373.';
      });
  }

  // ---------- the letter: stamp, then fly into the mark ----------
  function flyLetter(done) {
    var letter = $('.letter');
    var markSvg = $('.mark svg');
    if (!letter || !markSvg || !letter.animate || still()) { done(); return; }
    var stamp = $('.stamp', letter);
    stage.classList.add('out');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setTimeout(function () { ship(letter, stamp, markSvg, function () { stage.classList.remove('out'); done(); }); }, 320);
  }

  function ship(letter, stamp, markSvg, done) {
    var W = 210, H = 143, k0 = Math.min(1, window.innerWidth * 0.56 / 210);
    var s = stage.getBoundingClientRect();
    if (s.top < 60 || s.top + 200 > window.innerHeight) { stage.scrollIntoView({ block: 'center' }); s = stage.getBoundingClientRect(); }
    var m = markSvg.getBoundingClientRect();
    var x0 = s.left + Math.min(s.width, 640) / 2 - W / 2, y0 = s.top + Math.min(s.height, 340) / 2 - H / 2;
    var x1 = m.left + m.width * 0.3875 - W / 2, y1 = m.top + m.height * 0.706 - H / 2;
    var T = function (x, y, sc, r) {
      return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (sc * k0).toFixed(3) + ') rotate(' + r.toFixed(1) + 'deg)';
    };
    var anims = [];
    var run = function (el, frames, opts) {
      return new Promise(function (res) {
        var an = el.animate(frames, Object.assign({ fill: 'forwards' }, opts));
        anims.push(an);
        an.onfinish = res; an.oncancel = res;
      });
    };
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    // 1. the envelope settles where the form was
    run(letter, [{ transform: T(x0, y0 + 40, 0.7, -8), opacity: 0 }, { transform: T(x0, y0, 1, -3), opacity: 1 }],
      { duration: 520, delay: 200, easing: 'cubic-bezier(.16,1,.3,1)' })
      // 2. our logo is stamped on the top right, with a small thud
      .then(function () {
        anims.push(stamp.animate([
          { opacity: 0, transform: 'scale(2.6) rotate(-14deg)' },
          { opacity: 1, transform: 'scale(.9) rotate(4deg)', offset: 0.7 },
          { opacity: 1, transform: 'scale(1) rotate(3deg)' }
        ], { duration: 420, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }));
        return wait(300);
      })
      .then(function () {
        return run(letter, [{ transform: T(x0, y0, 1, -3), opacity: 1 }, { transform: T(x0, y0 + 5, 0.97, -2), opacity: 1 }, { transform: T(x0, y0, 1, -3), opacity: 1 }],
          { duration: 220, easing: 'ease-out' });
      })
      .then(function () { return wait(380); })
      // 3. shipped off along an arc into the sun mark
      .then(function () {
        var cx = Math.max(x1, x0 - 120) + 60, cy = Math.min(y0, y1) - 140;
        var frames = [];
        for (var k = 0; k <= 10; k++) {
          var t = k / 10, u = 1 - t;
          var x = u * u * x0 + 2 * u * t * cx + t * t * x1;
          var y = u * u * y0 + 2 * u * t * cy + t * t * y1 - (k === 1 ? 14 : 0);
          var r = -3 - 14 * t + Math.sin(t * Math.PI * 3) * 6;
          frames.push({ transform: T(x, y, 1 - 0.9 * t, r), opacity: k >= 9 ? (k === 10 ? 0 : 0.85) : 1, offset: t });
        }
        return run(letter, frames, { duration: 1600, easing: 'cubic-bezier(.5,0,.3,1)' });
      })
      .then(function () {
        spinMark(1);
        setTimeout(function () { anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); done(); }, 300);
      })
      .catch(function () { done(); });
  }

  refresh();
})();
