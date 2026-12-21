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

// Concept scene: the stage pins in the middle of the screen while the hero's cream is still sweeping in
// (the section starts 2.53 screens before the hero ends) and the headline fills in word by word there.
// Over the photo it reads in cream; where the cream "l" (and then the cream cover) has come in, it reads in
// forest, split exactly along the cream's edge: a cream copy sits in the hero under the wordmark, and the
// real forest headline is masked to the wordmark's shape. The garden photos and the paragraph keep their
// old timing (LEAD screens later), so nothing after the headline moves. Transform/opacity/mask only.
(function () {
  var sec = document.querySelector('.cz');
  if (!sec) return;
  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (rm && rm.matches) { sec.classList.add('cz-still'); return; }

  var head = sec.querySelector('.cz-h');
  var words = Array.prototype.slice.call(sec.querySelectorAll('.cz-h .w'));
  var photos = Array.prototype.slice.call(sec.querySelectorAll('.cz-ph'));
  var sub = sec.querySelector('.cz-sub');
  var LEAD = 1.28; // screens between the stage pinning and where the old scene used to start
  var top = 0, dist = 1, vh = 1, ticking = false, last = -1;

  // the cream copy, under the hero wordmark
  var hzStage = document.querySelector('.hz-stage'), hzSvg = document.querySelector('.hz-word svg');
  var cover = document.querySelector('.hz-cover');
  var ghost = null, ghostHead = null, ghostWords = [], maskUrl = '';
  if (hzStage && hzSvg && cover) {
    ghost = sec.querySelector('.cz-copy').cloneNode(true);
    ghost.classList.add('cz-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(ghost.querySelectorAll('[id]'), function (el) { el.removeAttribute('id'); });
    hzStage.insertBefore(ghost, hzStage.querySelector('.hz-shade').nextSibling);
    ghostHead = ghost.querySelector('.cz-h');
    ghostWords = Array.prototype.slice.call(ghost.querySelectorAll('.cz-h .w'));
    var m = hzSvg.cloneNode(true);
    m.removeAttribute('style'); m.removeAttribute('class'); m.removeAttribute('role'); m.removeAttribute('aria-label');
    m.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); m.setAttribute('fill', '#000');
    m.setAttribute('preserveAspectRatio', 'none');
    maskUrl = 'url("data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(m)) + '")';
  }
  function setMask(img, size, pos) {
    var st = head.style;
    st.setProperty('-webkit-mask-image', img); st.setProperty('mask-image', img);
    st.setProperty('-webkit-mask-size', size); st.setProperty('mask-size', size);
    st.setProperty('-webkit-mask-position', pos); st.setProperty('mask-position', pos);
    st.setProperty('-webkit-mask-repeat', 'no-repeat'); st.setProperty('mask-repeat', 'no-repeat');
  }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  var allPhotos = photos;
  function measure() {
    photos = allPhotos.filter(function (el) { return el.offsetParent !== null; }); // phones hide some
    top = sec.getBoundingClientRect().top + window.scrollY;
    vh = window.innerHeight;
    dist = Math.max(1, sec.offsetHeight - vh);
  }
  function frame() {
    ticking = false;
    var y = window.scrollY - top;
    if (y === last) return;
    last = y;
    var w = y / vh; // screens since the stage pinned

    // the headline: hidden until it is pinned, then filled in word by word
    var ho = clamp(w / 0.06).toFixed(3);
    head.style.opacity = ho;
    if (ghostHead) ghostHead.style.opacity = ho;
    var n = words.length;
    for (var i = 0; i < n; i++) {
      var o = (0.13 + 0.87 * clamp((w - (0.02 + i * 0.103)) / 0.22)).toFixed(3);
      words[i].style.opacity = o;
      if (ghostWords[i]) ghostWords[i].style.opacity = o;
    }
    // forest only where the cream is: the wordmark's shape, plus however far the cream cover has faded in
    if (ghost) {
      var c = parseFloat(cover.style.opacity) || 0;
      if (c >= 0.999 || w < 0) {
        if (head.dataset.mask) { setMask('none', 'auto', '0 0'); head.dataset.mask = ''; }
      } else {
        var r = hzSvg.getBoundingClientRect(), h = head.getBoundingClientRect();
        setMask(maskUrl + ', linear-gradient(rgba(0,0,0,' + c.toFixed(3) + '),rgba(0,0,0,' + c.toFixed(3) + '))',
          r.width.toFixed(1) + 'px ' + r.height.toFixed(1) + 'px, 100% 100%',
          (r.left - h.left).toFixed(1) + 'px ' + (r.top - h.top).toFixed(1) + 'px, 0 0');
        head.dataset.mask = '1';
      }
    }

    // photos and paragraph: the old scene's clock
    var od = dist - LEAD * vh;
    var p = clamp((y - LEAD * vh + vh * 0.6) / (od + vh * 0.6));
    for (var j = 0; j < photos.length; j++) {
      var sp = parseFloat(photos[j].getAttribute('data-speed')) || 1;
      var py = (0.42 - p) * vh * 2.3 * sp;
      photos[j].style.transform = 'translate3d(0,' + py.toFixed(1) + 'px,0) rotate(var(--r))';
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
  // five big stars open the reviews, shrink as you scroll and land as the small row under the first review
  var big = rz && rz.querySelector('.rz-stars'), bigS = big ? $$('.rz-stars svg') : [], mini0 = rz && rz.querySelector('.rz-q .rz-mini');
  var rzH = rz && rz.querySelector('.rz-h'), rzDots = rz && rz.querySelector('.rz-dots'), INTRO = 0.3, land = { x: 0, y: 0, s: 0.2 };
  function measure() {
    vh = window.innerHeight;
    if (rz) { rzTop = rz.getBoundingClientRect().top + window.scrollY; rzDist = Math.max(1, rz.offsetHeight - vh); }
    if (big && mini0) {
      var keep = big.style.transform; big.style.transform = 'none';
      var q0 = qs[0], kt = q0.style.transform; q0.style.transform = 'none';
      var a = big.getBoundingClientRect(), m = mini0.getBoundingClientRect();
      land = { x: (m.left + m.width / 2) - (a.left + a.width / 2), y: (m.top + m.height / 2) - (a.top + a.height / 2) + 20, s: m.width / a.width }; // +20: where the first review sits when it appears
      big.style.transform = keep; q0.style.transform = kt;
    }
  }
  function frame() {
    ticking = false;
    // parallax: offset by how far the photo's centre is from the screen's centre
    for (var i = 0; i < par.length; i++) {
      var b = par[i].getBoundingClientRect();
      if (b.bottom < -200 || b.top > vh + 200) continue;
      var d = (b.top + b.height / 2 - vh / 2) * parseFloat(par[i].getAttribute('data-par'));
      par[i].style.transform = 'translate3d(0,' + d.toFixed(1) + 'px,0)';
    }
    if (rz) {
      var raw = clamp((window.scrollY - rzTop) / rzDist), t = big ? clamp(raw / INTRO) : 1;
      var p = big ? clamp((raw - INTRO) / (1 - INTRO)) : raw, n = qs.length, seg = 1 / n;
      if (big) {
        var e = ease(clamp(t / 0.92));
        big.style.transform = 'translate3d(' + (land.x * e).toFixed(1) + 'px,' + (land.y * e).toFixed(1) + 'px,0) scale(' + (1 + (land.s - 1) * e).toFixed(4) + ')';
        big.style.opacity = t >= 1 ? '0' : '1';
        big.style.visibility = t >= 1 ? 'hidden' : 'visible';
        for (var k = 0; k < bigS.length; k++) {   // each star turns and lifts a little on its own way down
          var w = Math.sin((k + 1) * 1.7) * (1 - e);
          bigS[k].style.transform = 'translate3d(0,' + (w * 18).toFixed(1) + 'px,0) rotate(' + (w * 14).toFixed(1) + 'deg)';
        }
        var show = clamp((t - 0.9) / 0.1);
        if (rzH) rzH.style.opacity = show.toFixed(3);
        if (rzDots) rzDots.style.opacity = show.toFixed(3);
      }
      for (var j = 0; j < n; j++) {
        var c = (j + 0.5) * seg, x = (p - c) / seg;                 // -0.5..0.5 while this quote is the current one
        // fully shown through most of its slot, a quick hand-off at the edges so two quotes never sit on top of each other
        var o = j === 0 && x < 0 ? 1 : j === n - 1 && x > 0 ? 1 : clamp((0.5 - Math.abs(x)) / 0.14);
        if (big && t < 1) o = j === 0 ? clamp((t - 0.9) / 0.1) : 0;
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

// How we work: a camera rides a stepping-stone trail. It opens on the whole path, dives to stone 1, then
// follows the curve down and left/right to each stone, banking slightly into each turn. It never stops: it
// just slows near each stone. The camera eases toward the scroll position every frame so it glides, a solid
// line draws in behind it, moss patches drift past at two depths, and each step's words rise in on arrival.
(function () {
  var sec = document.querySelector('.hw');
  if (!sec) return;
  var world = sec.querySelector('.hw-world'), back = sec.querySelector('.hw-back'), front = sec.querySelector('.hw-front');
  var ghost = sec.querySelector('.hw-ghost'), walk = sec.querySelector('.hw-walk'), pebG = sec.querySelector('.hw-pebbles');
  var stones = Array.prototype.slice.call(sec.querySelectorAll('.hw-stone'));
  var txts = Array.prototype.slice.call(sec.querySelectorAll('.hw-txt')).map(function (el) {
    return { h: el.querySelector('h3'), p: el.querySelector('p') };
  });
  var W = 1800, H = 3400, P = [[640, 700], [1160, 1500], [640, 2300], [1160, 3100]];
  var CP = [[900, 380]].concat(P).concat([[900, 3400]]);
  function cr(a, b, c, d, t) { var t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); }
  function at(u) {
    var i = Math.min(Math.floor(u), CP.length - 2), t = u - i;
    var a = CP[Math.max(0, i - 1)], b = CP[i], c = CP[i + 1], d = CP[Math.min(CP.length - 1, i + 2)];
    return [cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)];
  }
  // trail + pebbles, and the trail's length at each control point (for the draw-in line)
  var N = 600, dd = [], len = [0], L = 0, prev = at(0);
  for (var k = 0; k <= N; k++) {
    var q = at(k / N * (CP.length - 1));
    if (k) { L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); len.push(L); }
    dd.push((k ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)); prev = q;
  }
  ghost.setAttribute('d', dd.join('')); walk.setAttribute('d', dd.join(''));
  walk.style.strokeDasharray = L + ' ' + L;
  function lenAt(u) { var f = u / (CP.length - 1) * N, i = Math.min(N - 1, Math.floor(f)); return len[i] + (len[i + 1] - len[i]) * (f - i); }
  var seed = 3, peb = [];
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  for (var d = 40, k2 = 0, gap = (window.innerWidth < 761 ? 1.6 : 1); d < L - 20; d += (62 + rnd() * 26) * gap) {
    while (k2 < N && len[k2 + 1] < d) k2++;
    var pq = at(k2 / N * (CP.length - 1));
    var near = P.some(function (s) { return Math.hypot(s[0] - pq[0], s[1] - pq[1]) < 130; });
    if (near) continue;
    var sz = 26 + rnd() * 18, off = (rnd() - 0.5) * 34;
    peb.push('<use href="#hwb' + Math.floor(rnd() * 3) + '" transform="translate(' + (pq[0] + off - sz / 2).toFixed(0) + ' ' + (pq[1] - sz / 2).toFixed(0) + ') rotate(' + Math.floor(rnd() * 360) + ' ' + sz / 2 + ' ' + sz / 2 + ') scale(' + (sz / 48).toFixed(2) + ')" opacity="' + (0.55 + rnd() * 0.35).toFixed(2) + '"></use>');
  }
  pebG.innerHTML = peb.join('');

  var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = rm && rm.matches;
  var lite = window.matchMedia && window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  var top = 0, dist = 1, vw = 1, vh = 1, sFit = 1, sFocus = 1, raf = 0;
  var cur = null;                                                      // eased camera {x,y,s,r,u}
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function focus(i) { var side = i % 2 ? 1 : -1; return [P[i][0] + side * 200, P[i][1]]; }
  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    sFit = Math.min(vw / W, vh / H) * 0.94;
    sFocus = Math.min(1, vw / 820, vh / 640);
    top = sec.getBoundingClientRect().top + window.scrollY;
    dist = Math.max(1, sec.offsetHeight - vh);
  }
  function target() {
    var p = clamp((window.scrollY - top) / dist);
    var u = p * 4, seg = Math.min(3, Math.floor(u)), t = u - seg;
    var m = t - 0.75 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);    // slows (never stops) at each stone
    var x, y, s, r = 0, pu;
    if (seg === 0) {
      var f = focus(0);
      x = lerp(W / 2, f[0], m); y = lerp(H / 2, f[1], m);
      s = Math.exp(lerp(Math.log(sFit), Math.log(sFocus), m)); pu = m;
      r = -2.5 * Math.sin(m * Math.PI);
    } else {
      var i = seg - 1, f0 = focus(i), f1 = focus(i + 1);
      var pt = at(i + 1 + m), bow = Math.sin(m * Math.PI);
      x = lerp(lerp(f0[0], f1[0], m), pt[0], bow * 0.7); y = lerp(lerp(f0[1], f1[1], m), pt[1], bow * 0.7);
      s = sFocus * (1 - 0.3 * bow);
      r = (i % 2 ? 3 : -3) * bow;                                      // bank into the turn
      pu = i + 1 + m;
    }
    return { x: x, y: y, s: s, r: r, u: u, pu: pu };
  }
  function cam(el, c, k, pad) {                                        // k: depth (1 = the trail itself); pad: layer bleed
    var s = c.s * k;
    el.style.transform = 'translate3d(' + (vw / 2).toFixed(1) + 'px,' + (vh / 2).toFixed(1) + 'px,0) rotate(' + (c.r * k).toFixed(3) + 'deg) scale(' + s.toFixed(4) + ') translate3d(' + (-c.x - pad).toFixed(1) + 'px,' + (-c.y - pad).toFixed(1) + 'px,0)';
  }
  function paint(c) {
    // the moss layers bleed 900px past the world on every side so their edges never come on screen
    if (lite) c = { x: c.x, y: c.y, s: c.s, r: 0, u: c.u, pu: c.pu };
    cam(world, c, 1, 0);
    if (!lite) { cam(back, c, 0.88, 900); cam(front, c, 1.22, 900); }
    walk.style.strokeDashoffset = (L - lenAt(Math.max(0, c.pu))).toFixed(1);
    for (var j = 0; j < 4; j++) {
      var dj = c.u - (j + 1);                                          // 0 when this stone is in focus
      var v = clamp(1 - (Math.abs(dj) - 0.18) / 0.3);
      var e = ease(v);
      txts[j].h.style.opacity = e.toFixed(3);
      txts[j].h.style.transform = 'translate3d(0,' + (40 * (1 - e)).toFixed(1) + 'px,0)';
      var e2 = ease(clamp(v * 1.25 - 0.25));
      txts[j].p.style.opacity = e2.toFixed(3);
      txts[j].p.style.transform = 'translate3d(0,' + (40 * (1 - e2)).toFixed(1) + 'px,0)';
      var g = 0.9 + 0.1 * e;
      stones[j].style.transform = 'scale(' + g.toFixed(3) + ') rotate(' + (-8 * (1 - e)).toFixed(2) + 'deg)';
    }
  }
  function tick() {
    raf = 0;
    var tg = target();
    if (!cur) cur = tg;
    var done = true;
    for (var key in tg) {
      var dlt = tg[key] - cur[key];
      cur[key] += dlt * 0.14;                                          // glide toward the scroll position
      if (Math.abs(dlt) > (key === 's' ? 0.0004 : 0.05)) done = false; else cur[key] = tg[key];
    }
    paint(cur);
    if (!done) raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  if (still) {
    sec.classList.add('hw-still');
    var fitStill = function () {
      vw = window.innerWidth; var s = Math.min(1, vw / W);
      world.style.transform = 'translate3d(' + ((vw - W * s) / 2) + 'px,0,0) scale(' + s + ')';
      back.style.display = front.style.display = 'none';
      walk.style.strokeDashoffset = 0;
      sec.querySelector('.hw-stage').style.height = Math.ceil(H * s + 80) + 'px';
    };
    fitStill(); window.addEventListener('resize', fitStill);
    return;
  }
  measure(); cur = null; tick();
  window.addEventListener('scroll', kick, { passive: true });
  ['resize', 'load', 'layoutchange'].forEach(function (ev) { window.addEventListener(ev, function () { measure(); kick(); }); });
})();

