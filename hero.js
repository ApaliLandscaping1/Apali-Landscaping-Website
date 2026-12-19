// Hero scroll: the hero is pinned while you scroll through it. The line and buttons lift away,
// the photo pushes in, and the wordmark grows until the stroke of the "l" fills the screen in cream,
// which hands off to the cream section below. Only transform/opacity change, once per frame.
(function () {
  var sec = document.querySelector('.hz');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('hz-still'); return; }

  var img = sec.querySelector('.hz-img');
  var word = sec.querySelector('.hz-word');
  var copy = sec.querySelector('.hz-copy');
  var cover = sec.querySelector('.hz-cover');

  var top = 0, dist = 1, ticking = false, last = -1;
  var MAXZ = Math.log(90); // worked out in measure(): just enough for the l stroke to pass every edge

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function span(p, a, b) { return clamp((p - a) / (b - a)); }
  function ease(x) { return x * x * (3 - 2 * x); }

  function measure() {
    var r = sec.getBoundingClientRect();
    top = r.top + window.scrollY;
    // the last screen of the hero is a cream hold that the next section scrolls up over
    dist = Math.max(1, sec.offsetHeight - 2 * window.innerHeight);
    // (the next section starts 1.25 screens before the hero ends and scrolls over the cream hold)
    // the l stroke spans x 231-249 and y 6.6-112.7 of the 294.3 x 143.6 wordmark; the zoom centre is inside it
    var svg = word.firstElementChild, prev = word.style.transform;
    word.style.transform = 'none';
    var b = svg.getBoundingClientRect();
    word.style.transform = prev;
    var k = b.width / 294.3, ox = b.left + 240 * k, oy = b.top + 60 * k;
    var vw = window.innerWidth, vh = window.innerHeight;
    var need = Math.max(Math.max(ox, vw - ox) / (9 * k), Math.max(oy, vh - oy) / (46 * k));
    MAXZ = Math.log(Math.max(4, need * 1.12));
  }

  function frame() {
    ticking = false;
    var p = clamp((window.scrollY - top) / dist);
    if (p === last) return;
    last = p;
    // the top bar's quote button waits until the hero's own one has lifted away
    document.documentElement.classList.toggle('at-hero', p < 0.12);

    var c = ease(span(p, 0, 0.2));
    copy.style.opacity = 1 - c;
    copy.style.transform = 'translate3d(0,' + (-70 * c).toFixed(1) + 'px,0)';

    img.style.transform = 'scale(' + (1 + 0.22 * ease(span(p, 0, 0.8))).toFixed(4) + ')';

    var z = span(p, 0.05, 0.86);
    var s = Math.exp(MAXZ * z * z);
    word.style.transform = 'scale(' + s.toFixed(3) + ')';

    cover.style.opacity = ease(span(p, 0.8, 0.88)).toFixed(3);
    // the drop shadow only helps at rest; dropping it while zooming keeps the repaint cheap
    var svg = word.firstElementChild; var f = p > 0.02 ? 'none' : '';
    if (svg.style.filter !== f && (f || svg.dataset.f)) { if (!svg.dataset.f) svg.dataset.f = svg.style.filter; svg.style.filter = f || svg.dataset.f; }
  }

  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); last = -1; onScroll(); });
  window.addEventListener('load', function () { measure(); last = -1; onScroll(); });
})();

// Concept scene: pinned for two screens. The headline fills in word by word, real garden photos drift up
// past it at their own speeds, then the paragraph and link settle in. Transform/opacity only.
(function () {
  var sec = document.querySelector('.cz');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('cz-still'); return; }

  var words = Array.prototype.slice.call(sec.querySelectorAll('.cz-h .w'));
  var photos = Array.prototype.slice.call(sec.querySelectorAll('.cz-ph'));
  var sub = sec.querySelector('.cz-sub');
  var top = 0, dist = 1, vh = 1, ticking = false, last = -1;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function measure() {
    top = sec.getBoundingClientRect().top + window.scrollY;
    vh = window.innerHeight;
    dist = Math.max(1, sec.offsetHeight - vh);
  }
  function frame() {
    ticking = false;
    // start a little before the stage pins, while it is still rising over the hero's cream
    var p = (window.scrollY - top + vh * 0.6) / (dist + vh * 0.6);
    p = clamp(p);
    if (p === last) return;
    last = p;
    var n = words.length;
    for (var i = 0; i < n; i++) {
      var a = 0.08 + i * (0.42 / n);
      words[i].style.opacity = (0.13 + 0.87 * clamp((p - a) / 0.1)).toFixed(3);
    }
    for (var j = 0; j < photos.length; j++) {
      var sp = parseFloat(photos[j].getAttribute('data-speed')) || 1;
      var y = (0.42 - p) * vh * 2.3 * sp;
      photos[j].style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0) rotate(var(--r))';
    }
    var s = clamp((p - 0.55) / 0.15);
    s = s * s * (3 - 2 * s);
    sub.style.opacity = s.toFixed(3);
    sub.style.transform = 'translate3d(0,' + (24 * (1 - s)).toFixed(1) + 'px,0)';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); last = -1; onScroll(); });
  window.addEventListener('load', function () { measure(); last = -1; onScroll(); });
})();

// Quote scene: a garden photo starts as a small tilted print on cream and grows to fill the screen,
// the forest shade comes over it, then the form rises in. Links to #quote land at the end (data-land).
(function () {
  var sec = document.querySelector('.qz');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('qz-still'); return; }
  var photo = sec.querySelector('.qz-photo');
  var shade = sec.querySelector('.qz-shade');
  var inner = sec.querySelector('.qz-in');
  var top = 0, dist = 1, small = 0.3, ticking = false, last = -1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(x) { return x * x * (3 - 2 * x); }
  function measure() {
    top = sec.getBoundingClientRect().top + window.scrollY;
    dist = Math.max(1, sec.offsetHeight - window.innerHeight);
    small = window.innerWidth < 760 ? 0.52 : 0.28;
  }
  function frame() {
    ticking = false;
    var raw = (window.scrollY - top) / dist;
    // the top bar's quote button would point at the form you're already looking at
    document.documentElement.classList.toggle('at-quote', raw > 0.62 && raw < 1 + 0.5 * window.innerHeight / dist);
    var p = clamp(raw);
    if (p === last) return;
    last = p;
    var g = ease(clamp(p / 0.5));
    var s = small + (1.06 - small) * g; // ends a touch past full so the torn print edge sits off screen
    photo.style.transform = 'scale(' + s.toFixed(4) + ') rotate(' + (-3 * (1 - g)).toFixed(2) + 'deg)';
    shade.style.opacity = (0.55 * ease(clamp((p - 0.32) / 0.25))).toFixed(3);
    var f = ease(clamp((p - 0.55) / 0.2));
    inner.style.opacity = f.toFixed(3);
    inner.style.visibility = f > 0.01 ? 'visible' : 'hidden';
    inner.style.transform = 'translate3d(0,' + (30 * (1 - f)).toFixed(1) + 'px,0)';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); last = -1; onScroll(); });
  window.addEventListener('load', function () { measure(); last = -1; onScroll(); });
})();

// Showcase: pinned while the row of services slides sideways; the section's height is set from the row's width.
(function () {
  var sec = document.querySelector('.hs');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('hs-still'); return; }
  var track = sec.querySelector('.hs-track'), bar = sec.querySelector('.hs-bar i');
  var top = 0, dist = 1, slide = 0, ticking = false, last = -1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function measure() {
    var vw = window.innerWidth, vh = window.innerHeight;
    slide = Math.max(0, track.scrollWidth - vw);
    sec.style.height = Math.round(vh + slide + vh * 0.35) + 'px'; // a short hold at each end
    top = sec.getBoundingClientRect().top + window.scrollY;
    dist = Math.max(1, sec.offsetHeight - vh);
  }
  function frame() {
    ticking = false;
    var p = clamp((window.scrollY - top) / dist);
    if (p === last) return;
    last = p;
    var q = clamp((p - 0.1) / 0.8);
    track.style.transform = 'translate3d(' + (-slide * q).toFixed(1) + 'px,0,0)';
    bar.style.transform = 'scaleX(' + q.toFixed(4) + ')';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function remeasure() { measure(); last = -1; onScroll(); window.dispatchEvent(new Event('layoutchange')); }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
})();

// Electric: pinned. The jagged "engine noise" line flattens, turns into one calm pencil line, and that line
// rises to underline "Quiet by design." Then two short lines settle in underneath. Transform/opacity only.
(function () {
  var sec = document.querySelector('.ez');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('ez-still'); return; }
  var wave = sec.querySelector('.ez-wave'), svgs = sec.querySelectorAll('.ez-wave svg'), rule = sec.querySelector('.ez-rule');
  var h2 = sec.querySelector('.ez-h'), end = sec.querySelector('.ez-end');
  var head = sec.querySelector('.ez-head');
  var top = 0, dist = 1, dy = 0, sx = 1, ey = 0, cy = 0, ticking = false, last = -1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(x) { return x * x * (3 - 2 * x); }
  function measure() {
    top = sec.getBoundingClientRect().top + window.scrollY;
    dist = Math.max(1, sec.offsetHeight - window.innerHeight);
    var prev = wave.style.transform, prevE = end.style.transform, prevH = head.style.transform;
    wave.style.transform = 'none'; end.style.transform = 'none'; head.style.transform = 'none';
    var w = wave.getBoundingClientRect(), hb = h2.getBoundingClientRect(), eb = end.getBoundingClientRect();
    wave.style.transform = prev; end.style.transform = prevE; head.style.transform = prevH;
    ey = (hb.bottom + 6 + Math.max(28, window.innerHeight * 0.045)) - eb.top; // the two lines sit just under the new underline
    // then the whole group (headline, underline, lines) eases down to sit in the middle of the screen
    var hd = head.getBoundingClientRect(), stage = sec.querySelector('.ez-stage').getBoundingClientRect();
    cy = (stage.top + stage.height / 2) - (hd.top + eb.bottom + ey) / 2;
    // land the line just under the headline's baseline area, as wide as the headline
    dy = (hb.bottom + 6) - (w.top + w.height / 2);
    sx = Math.min(1, hb.width / w.width);
  }
  function frame() {
    ticking = false;
    var p = clamp((window.scrollY - top) / dist);
    if (p === last) return;
    last = p;
    var a = 1 - 0.99 * ease(clamp((p - 0.06) / 0.42));
    var c = ease(clamp((p - 0.4) / 0.1));          // jagged strokes hand over to the clean line
    for (var i = 0; i < 2; i++) {
      svgs[i].style.transform = 'scaleY(' + (a * (i ? 1 : 0.8)).toFixed(3) + ')';
      svgs[i].style.opacity = (1 - c).toFixed(3);
    }
    rule.style.opacity = c.toFixed(3);
    var m = ease(clamp((p - 0.5) / 0.2));          // the line rises to underline the headline
    var g = ease(clamp((p - 0.62) / 0.2));
    head.style.transform = 'translate3d(0,' + (cy * g).toFixed(1) + 'px,0)';
    wave.style.transform = 'translate3d(0,' + (dy * m + cy * g).toFixed(1) + 'px,0) scaleX(' + (1 - (1 - sx) * m).toFixed(4) + ')';
    var f = ease(clamp((p - 0.66) / 0.16));
    end.style.opacity = f.toFixed(3);
    end.style.transform = 'translate3d(0,' + (ey + cy * g + 24 * (1 - f)).toFixed(1) + 'px,0)';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function re() { measure(); last = -1; onScroll(); }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  ['resize', 'load', 'layoutchange'].forEach(function (ev) { window.addEventListener(ev, re); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(re);
})();

// Reveals, parallax photos, the reviews scene and the contact photo settle. Transform/opacity only.
(function () {
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = rm && rm.matches;
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(x) { return x * x * (3 - 2 * x); }

  // rise into place once, when a fifth of the element is on screen
  var rvs = $$('.rv');
  if (still || !('IntersectionObserver' in window)) rvs.forEach(function (el) { el.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.2 });
    rvs.forEach(function (el) { io.observe(el); });
  }
  if (still) { var r = document.querySelector('.rz'); if (r) r.classList.add('rz-still'); return; }

  var par = $$('[data-par]'), rz = document.querySelector('.rz'), qs = rz ? $$('.rz-q') : [], dots = rz ? $$('.rz-dots i') : [];
  var ct = document.querySelector('.ct'), ctImg = ct && ct.querySelector('.ct-img');
  var rzTop = 0, rzDist = 1, vh = 1, ticking = false;
  function measure() {
    vh = window.innerHeight;
    if (rz) { rzTop = rz.getBoundingClientRect().top + window.scrollY; rzDist = Math.max(1, rz.offsetHeight - vh); }
  }
  function frame() {
    ticking = false;
    // parallax: offset by how far the photo's centre is from the screen's centre
    for (var i = 0; i < par.length; i++) {
      var b = par[i].getBoundingClientRect();
      if (b.bottom < -200 || b.top > vh + 200) continue;
      var d = (b.top + b.height / 2 - vh / 2) * parseFloat(par[i].getAttribute('data-par'));
      par[i].style.transform = 'translate3d(0,' + d.toFixed(1) + 'px,0)' + (par[i].classList.contains('ab-a') ? ' rotate(-2deg)' : '');
    }
    if (rz) {
      var p = clamp((window.scrollY - rzTop) / rzDist), n = qs.length, seg = 1 / n;
      for (var j = 0; j < n; j++) {
        var c = (j + 0.5) * seg, x = (p - c) / seg;                 // -0.5..0.5 while this quote is the current one
        // fully shown through most of its slot, a quick hand-off at the edges so two quotes never sit on top of each other
        var o = j === 0 && x < 0 ? 1 : j === n - 1 && x > 0 ? 1 : clamp((0.5 - Math.abs(x)) / 0.14);
        qs[j].style.opacity = ease(o).toFixed(3);
        qs[j].style.transform = 'translate3d(0,' + (-x * 40).toFixed(1) + 'px,0)';
        qs[j].style.visibility = o > 0.01 ? 'visible' : 'hidden';
        if (dots[j]) dots[j].classList.toggle('on', Math.abs(x) <= 0.5 || (j === 0 && x < 0) || (j === n - 1 && x > 0));
      }
    }
    if (ctImg) {
      var cb = ct.getBoundingClientRect();
      var k = clamp((vh - cb.top) / (vh + cb.height * 0.5));
      ctImg.style.transform = 'scale(' + (1.14 - 0.14 * ease(k)).toFixed(4) + ')';
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  measure(); frame();
  window.addEventListener('scroll', onScroll, { passive: true });
  ['resize', 'load', 'layoutchange'].forEach(function (ev) { window.addEventListener(ev, function () { measure(); onScroll(); }); });
})();

// How we work: a camera rides the dotted trail. It starts on the whole path, dives in to stone 1, then follows
// the curve down and across (left, right, left, right) to each stone, pulling back a little between stops.
(function () {
  var sec = document.querySelector('.hw');
  if (!sec) return;
  var world = sec.querySelector('.hw-world'), path = sec.querySelector('.hw-trail path');
  var txts = Array.prototype.slice.call(sec.querySelectorAll('.hw-txt'));
  var W = 1800, H = 3400, P = [[640, 700], [1160, 1500], [640, 2300], [1160, 3100]];
  var CP = [[900, 380]].concat(P).concat([[900, 3400]]);           // trail runs from the title off the bottom
  function cr(a, b, c, d, t) {                                       // Catmull-Rom, one axis
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  }
  function at(u) {                                                    // u in 0..CP.length-1
    var i = Math.min(Math.floor(u), CP.length - 2), t = u - i;
    var a = CP[Math.max(0, i - 1)], b = CP[i], c = CP[i + 1], d = CP[Math.min(CP.length - 1, i + 2)];
    return [cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)];
  }
  var dd = [];
  for (var k = 0; k <= 400; k++) { var q = at(k / 400 * (CP.length - 1)); dd.push((k ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
  path.setAttribute('d', dd.join(''));

  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = rm && rm.matches;
  var top = 0, dist = 1, vw = 1, vh = 1, sFit = 1, sFocus = 1, ticking = false, last = -1;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    sFit = Math.min(vw / W, vh / H) * 0.94;
    sFocus = Math.min(1, vw / 820, vh / 640);
    if (still) {
      sec.classList.add('hw-still');
      var s = Math.min(1, vw / W);
      world.style.transform = 'translate3d(' + ((vw - W * s) / 2) + 'px,0,0) scale(' + s + ')';
      sec.querySelector('.hw-stage').style.height = Math.ceil(H * s + 80) + 'px';
      return;
    }
    top = sec.getBoundingClientRect().top + window.scrollY;
    dist = Math.max(1, sec.offsetHeight - vh);
  }
  // where the camera looks for stone i: between the stone and its words
  function focus(i) { var side = i % 2 ? 1 : -1; return [P[i][0] + side * 200, P[i][1]]; }
  function frame() {
    ticking = false;
    var p = clamp((window.scrollY - top) / dist);
    if (p === last) return;
    last = p;
    var cx, cy, s, active = -1;
    var intro = 0.14;
    if (p < intro) {                                                 // whole trail -> dive to stone 1
      var e = ease(p / intro), f = focus(0);
      cx = lerp(W / 2, f[0], e); cy = lerp(H / 2, f[1], e);
      s = Math.exp(lerp(Math.log(sFit), Math.log(sFocus), e));
      if (e > 0.85) active = 0;
    } else {
      var v = Math.min(3, (p - intro) / (1 - intro) * 3.35);          // 0..3 across the four stones, with a hold at the end
      var i = Math.min(2, Math.floor(v)), t = v - i;
      var hold = 0.3, m = t < hold ? 0 : ease((t - hold) / (1 - hold)); // linger on each stone, then travel
      if (v >= 3) { i = 2; m = 1; }
      var f0 = focus(i), f1 = focus(i + 1);
      var pt = at(i + 1 + m), lin = [lerp(f0[0], f1[0], m), lerp(f0[1], f1[1], m)];
      var bow = Math.sin(m * Math.PI);                                 // follow the curve itself mid-trip
      cx = lerp(lin[0], pt[0], bow * 0.7); cy = lerp(lin[1], pt[1], bow * 0.7);
      s = sFocus * (1 - 0.32 * bow);                                   // pull back a little while moving
      active = m < 0.5 ? i : i + 1;
    }
    world.style.transform = 'translate3d(' + (vw / 2 - cx * s).toFixed(1) + 'px,' + (vh / 2 - cy * s).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';
    for (var j = 0; j < txts.length; j++) txts[j].style.opacity = active === -1 || active === j ? 1 : 0.25;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function re() { measure(); last = -1; if (!still) onScroll(); }
  measure(); if (!still) { frame(); window.addEventListener('scroll', onScroll, { passive: true }); }
  ['resize', 'load', 'layoutchange'].forEach(function (ev) { window.addEventListener(ev, re); });
})();

