// Apali Landscaping site script (home page and work page)
// 1. The sun mark turns as you scroll and switches colour with the section under it.
// 2. Clicking the mark spins it and scrolls back to the top.
// 3. The glass top bar: a pill slides to the section you are in; links land mid-section.
// 4. Work page: filters and a full-size photo viewer.
// 5. Cookie-free visit counting for the admin page.
// 6. The quote form: one question at a time, then the letter is stamped and flies to the mark.
// Scroll work is batched into one requestAnimationFrame and only touches transform/opacity,
// with section positions cached on load/resize, so scrolling stays at 60fps.

(function () {
  'use strict';

  var SUPABASE_URL = 'https://uarusgwawweptxloavqb.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_MG81K0KJ-y_zMZSD24x5Dw_N-nzYNcF'; // public key, safe in the browser
  // Supabase edge function that saves the request and texts/emails Aidan.
  var QUOTE_ENDPOINT = SUPABASE_URL + '/functions/v1/submit-quote';
  var TURN_SPEED = 0.12; // degrees of rotation per pixel scrolled

  var rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var still = function () { return !!(rm && rm.matches); };
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var mark = $('.mark');
  var turn = $('.mk-turn');
  var markToned = $$('[data-tone]').filter(function (el) { return !el.closest('.navpill'); });
  var nav = $('.navpill');
  var ind = nav && $('.ind', nav);
  var navLinks = nav ? $$('a', nav) : [];

  // ---------- cached section positions (no layout reads while scrolling) ----------
  var toneZones = [];   // [{top, bottom, tone}]
  var navZones = [];    // [{top, bottom, link}]
  var markY = 78;       // vertical centre of the mark, in viewport px
  var barY = 50;        // vertical centre of the glass bar (top on desktop, bottom on phones)
  var NAV_FOR = { concept: '#concept', showcase: '#showcase', how: '#how', about: '#about', quote: '#quote', contact: '#quote' };

  function measure() {
    var sy = window.scrollY;
    toneZones = $$('[data-logo]').map(function (el) {
      var r = el.getBoundingClientRect();
      // A rough edge (.ske) hangs the previous section's colour over this section's top, so start the zone below it.
      var edge = $(':scope > .ske:not(.up)', el);
      var lip = edge ? edge.offsetHeight * 0.75 : 0;
      // data-logo-skip: screens to wait before the zone starts (the concept stage pins while the hero photo still shows)
      lip += (parseFloat(el.getAttribute('data-logo-skip')) || 0) * window.innerHeight;
      return { top: r.top + sy + lip, bottom: r.bottom + sy, tone: el.getAttribute('data-logo') === 'dark' ? 'rust' : 'cream' };
    });
    navZones = [];
    $$('section[id]').forEach(function (sec) {
      var href = NAV_FOR[sec.id];
      var link = href && navLinks.filter(function (a) { return a.getAttribute('href') === href; })[0];
      var r = sec.getBoundingClientRect();
      navZones.push({ top: r.top + sy, bottom: r.bottom + sy, link: link || null });
    });
    if (mark) { var m = mark.getBoundingClientRect(); markY = m.top + m.height / 2; }
    if (nav) { var nb = nav.getBoundingClientRect(); barY = nb.top + nb.height / 2; }
    placeIndicator(current, true);
  }

  // ---------- the sliding glass pill ----------
  var current = nav ? $('a[aria-current="page"]', nav) : null; // the work page marks "Showcase" in the HTML
  var pageLink = current; // on other pages the pill stays on that page's link instead of following the scroll
  var lockUntil = 0;
  function placeIndicator(link, instant) {
    if (!ind) return;
    navLinks.forEach(function (a) { if (a !== link && a.getAttribute('aria-current') !== 'page') a.removeAttribute('aria-current'); });
    if (!link) { ind.classList.remove('on'); return; }
    if (link.getAttribute('aria-current') !== 'page') link.setAttribute('aria-current', 'location');
    if (instant || !ind.classList.contains('on')) ind.classList.add('snap');
    ind.style.setProperty('--x', link.offsetLeft + 'px');
    ind.style.setProperty('--w', link.offsetWidth + 'px');
    var moving = !ind.classList.contains('snap');
    ind.classList.add('on');
    if (ind.classList.contains('snap')) { void ind.offsetWidth; ind.classList.remove('snap'); }
    if (moving) lift(520);
  }
  // The lens lifts out of the bar (bigger, magnifying) while it moves or the page scrolls, then settles.
  var liftTimer = 0;
  function lift(ms) {
    if (!nav || still()) return;
    nav.classList.add('lift');
    clearTimeout(liftTimer);
    liftTimer = setTimeout(function () { nav.classList.remove('lift'); }, ms);
  }
  function setCurrent(link, instant) {
    if (link === current) return;
    current = link;
    placeIndicator(link, instant);
  }

  // ---------- one frame of scroll work ----------
  var tone = 'cream', barTone = 'cream';
  var ticking = false, lastY = window.scrollY;
  function zoneAt(zones, y) {
    for (var i = zones.length - 1; i >= 0; i--) if (y >= zones[i].top && y < zones[i].bottom) return zones[i];
    return null;
  }
  function frame() {
    ticking = false;
    var y = window.scrollY;
    if (turn) turn.style.transform = still() ? '' : 'rotate(' + (y * TURN_SPEED).toFixed(2) + 'deg)';
    var z = zoneAt(toneZones, y + markY);
    var next = z ? z.tone : 'cream';
    if (next !== tone) {
      tone = next;
      markToned.forEach(function (el) { el.setAttribute('data-tone', tone); });
    }
    if (nav) {
      var bz = zoneAt(toneZones, y + barY);
      var nb = bz ? bz.tone : 'cream';
      if (nb !== barTone) { barTone = nb; nav.setAttribute('data-tone', barTone); }
      if (Math.abs(y - lastY) > 2 && ind && ind.classList.contains('on')) lift(260);
      lastY = y;
    }
    if (!pageLink && navZones.length && Date.now() > lockUntil) {
      var nz = zoneAt(navZones, y + window.innerHeight / 2);
      setCurrent(nz ? nz.link : null);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  var resizeTimer;
  window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { measure(); frame(); }, 120); });
  window.addEventListener('load', function () { measure(); frame(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); frame(); });
  if (rm && rm.addEventListener) rm.addEventListener('change', onScroll);
  measure();
  frame();

  function spinMark(turns) {
    var spin = $('.mark .mk-spin');
    if (spin && spin.animate && !still()) {
      spin.getAnimations && spin.getAnimations().forEach(function (a) { a.finish && a.finish(); });
      spin.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + 360 * turns + 'deg)' }],
        { duration: 1200, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
  }

  // Top bar links land with the middle of the section in the middle of the screen.
  function scrollToMiddle(el, instant) {
    var r = el.getBoundingClientRect();
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var y = window.scrollY + r.top + r.height / 2 - window.innerHeight / 2;
    // pinned scenes that finish with their content (the quote form) land on their last screen instead
    if (el.getAttribute('data-land') === 'end' && !still()) y = window.scrollY + r.bottom - window.innerHeight;
    // scenes that open with an overview land at their first screen, about to dive in
    if (el.getAttribute('data-land') === 'start' && !still()) y = window.scrollY + r.top + (r.height - window.innerHeight) * 0.02;
    window.scrollTo({ top: Math.max(0, Math.min(max, y)), behavior: instant || still() ? 'auto' : 'smooth' });
  }

  // ---------- the menu: a full-screen panel that drops from the top ----------
  var menu = $('#menu');
  var menuBtn = $('.tb-menu');
  var menuOpen = false;
  function openMenu() {
    if (!menu || menuOpen) return;
    menuOpen = true;
    menu.classList.add('open');
    document.documentElement.classList.add('menu-open');
    document.documentElement.style.overflow = 'hidden';
    menuBtn.setAttribute('aria-expanded', 'true');
    $('.tb-label', menuBtn).textContent = 'Close';
    // focus the panel itself (not a link) so keyboard users start inside without a ring flashing on the first link
    var panel = $('.mn-in', menu);
    if (panel) setTimeout(function () { panel.focus({ preventScroll: true }); }, still() ? 0 : 350);
  }
  function closeMenu(refocus) {
    if (!menu || !menuOpen) return;
    menuOpen = false;
    menu.classList.remove('open');
    document.documentElement.classList.remove('menu-open');
    document.documentElement.style.overflow = '';
    menuBtn.setAttribute('aria-expanded', 'false');
    $('.tb-label', menuBtn).textContent = 'Menu';
    if (refocus) menuBtn.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', function (e) {
    if (!menuOpen) return;
    if (e.key === 'Escape') { closeMenu(true); return; }
    if (e.key === 'Tab') { // keep focus inside the menu and its button
      var f = [menuBtn].concat($$('a', menu));
      var i = f.indexOf(document.activeElement); // -1 while the panel itself has focus
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  document.addEventListener('click', function (e) {
    var barLink = e.target.closest && e.target.closest('.mn a, .tb-quote, a[href="#quote"]');
    if (barLink) {
      var href = barLink.getAttribute('href') || '';
      var target = href.charAt(0) === '#' && document.getElementById(href.slice(1));
      var fromMenu = !!barLink.closest('.mn');
      if (fromMenu) closeMenu(false);
      if (target) {
        e.preventDefault();
        // let the menu start lifting before the page moves underneath it
        setTimeout(function () { scrollToMiddle(target); }, fromMenu && !still() ? 260 : 0);
        if (history.replaceState) history.replaceState(null, '', href);
      }
      return; // links to other pages (work page -> home sections) follow normally
    }
    if (e.target.closest && e.target.closest('.tb-menu')) { menuOpen ? closeMenu(true) : openMenu(); return; }
    var m = e.target.closest && e.target.closest('.mark');
    if (!m) return;
    e.preventDefault();
    closeMenu(false);
    spinMark(2);
    // came here from another page of the site: the mark takes you back to where you were there
    var back = backEntry();
    if (back) {
      try { sessionStorage.removeItem(BACK_KEY); sessionStorage.setItem(RESTORE_KEY, JSON.stringify(back)); } catch (err) {}
      setTimeout(function () { location.href = back.path; }, still() ? 0 : 320);
      return;
    }
    window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  });

  // ---------- the mark goes back to where you were ----------
  // Following a link to another page of the site remembers this page and how far down it was scrolled
  // (sessionStorage, this tab only). On the page it leads to, the corner mark returns there instead of
  // scrolling to the top; with nothing remembered, it scrolls to the top as before.
  var BACK_KEY = 'apali-back', RESTORE_KEY = 'apali-restore';
  function pageKey(path) { return path.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/'; }
  function backEntry() {
    try {
      var b = JSON.parse(sessionStorage.getItem(BACK_KEY) || 'null');
      return b && b.to === pageKey(location.pathname) && typeof b.path === 'string' && b.path.charAt(0) === '/' ? b : null;
    } catch (err) { return null; }
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.classList.contains('mark') || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
    if (url.origin !== location.origin || pageKey(url.pathname) === pageKey(location.pathname)) return;
    try {
      sessionStorage.setItem(BACK_KEY, JSON.stringify({
        path: location.pathname + location.search, y: Math.round(window.scrollY), to: pageKey(url.pathname)
      }));
    } catch (err) {}
  }, true);
  function markLabel() {
    var mk = $('.mark');
    if (mk) mk.setAttribute('aria-label', backEntry() ? 'Apali, back to where you were' : 'Apali, back to the top');
  }
  markLabel();
  window.addEventListener('pageshow', markLabel);
  // arriving back: put the page where it was
  var restore = null;
  try {
    restore = JSON.parse(sessionStorage.getItem(RESTORE_KEY) || 'null');
    sessionStorage.removeItem(RESTORE_KEY);
  } catch (err) {}
  if (restore && pageKey(restore.path.split('?')[0]) === pageKey(location.pathname) && restore.y > 0) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    var goBack = function () { window.scrollTo({ top: restore.y, left: 0, behavior: 'instant' }); };
    goBack();
    window.addEventListener('load', function () { goBack(); setTimeout(goBack, 60); });
  }

  // Arriving from another page with #section: land mid-section too.
  if (location.hash && /^#[\w-]+$/.test(location.hash)) {
    var landing = document.getElementById(location.hash.slice(1));
    if (landing && landing.tagName === 'SECTION') {
      window.addEventListener('load', function () { setTimeout(function () { scrollToMiddle(landing, true); }, 0); });
    }
  }

  // ---------- work page: filters and photo viewer ----------
  var grid = $('.wgrid');
  if (grid) {
    var tiles = $$('.wtile', grid);
    var chips = $$('[data-filter]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        tiles.forEach(function (t) {
          var show = f === 'all' || (' ' + t.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') > -1;
          t.hidden = !show;
        });
        measure();
      });
    });

    var viewer = $('#viewer');
    var vImg = viewer && $('img', viewer);
    var at = 0;
    function visible() { return tiles.filter(function (t) { return !t.hidden; }); }
    function openAt(i) {
      var list = visible();
      if (!list.length) return;
      at = (i + list.length) % list.length;
      var t = list[at], img = $('img', t);
      vImg.src = t.getAttribute('data-full');
      vImg.alt = img.alt;
      if (!viewer.open) viewer.showModal();
    }
    tiles.forEach(function (t) {
      $('button', t).addEventListener('click', function () { openAt(visible().indexOf(t)); });
    });
    if (viewer) {
      $('[data-prev]', viewer).addEventListener('click', function () { openAt(at - 1); });
      $('[data-next]', viewer).addEventListener('click', function () { openAt(at + 1); });
      $('[data-close]', viewer).addEventListener('click', function () { viewer.close(); });
      viewer.addEventListener('click', function (e) { if (e.target === viewer) viewer.close(); });
      viewer.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') openAt(at - 1);
        if (e.key === 'ArrowRight') openAt(at + 1);
      });
    }
  }

  // ---------- visit counting (no cookies, no IP addresses) ----------
  (function track() {
    var h = location.hostname;
    if (!/^(www\.)?apalilandscaping\.com$|github\.io$/.test(h)) return; // only the live site counts
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    var fresh = false;
    try { fresh = !sessionStorage.getItem('apali-v'); sessionStorage.setItem('apali-v', '1'); } catch (e) {}
    var w = Math.min(screen.width, screen.height);
    var device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : (w >= 600 && w < 1024 && 'ontouchend' in document ? 'tablet' : 'desktop');
    var send = function () {
      fetch(SUPABASE_URL + '/rest/v1/rpc/track_view', {
        method: 'POST', keepalive: true,
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_path: location.pathname, p_referrer: document.referrer || '', p_device: device, p_new_session: fresh })
      }).catch(function () {});
    };
    if (window.requestIdleCallback) requestIdleCallback(send, { timeout: 4000 }); else setTimeout(send, 1500);
  })();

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
    var x1 = m.left + m.width * 0.5 - W / 2, y1 = m.top + m.height * 0.5 - H / 2;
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

// The text cursor in the quote form takes a new brand colour with every word typed.
(function () {
  var dark = ['#f2dccc', '#d8de96', '#678364', '#a05e49', '#8b432a']; // on the forest card
  var light = ['#3a4936', '#8b432a', '#678364', '#a05e49', '#546c4e']; // on the cream paper
  var ins = document.querySelectorAll('#quote .qin');
  Array.prototype.forEach.call(ins, function (el) {
    var set = el.closest('.qp') ? dark : light;
    function paint() {
      var words = el.value.trim() ? el.value.trim().split(/\s+/).length : 0;
      if (/\s$/.test(el.value)) words++; // a new word has begun
      el.style.caretColor = set[Math.max(0, words - 1) % set.length];
    }
    el.addEventListener('input', paint);
    el.addEventListener('focus', paint);
    paint();
  });
})();
