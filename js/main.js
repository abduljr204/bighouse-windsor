/* Big House Painting & Mudding — the site paints itself */
(function () {
  'use strict';
  var d = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var RM = d.classList.contains('rm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var G = window.gsap;
  var ST = window.ScrollTrigger;
  var FX = !!(G && ST && !RM);              // animations enabled
  if (!G) d.classList.remove('intro');       // never trap the page behind the intro

  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var NS = 'http://www.w3.org/2000/svg';

  /* ------------------------------------------------------------------ brush strokes */
  var bid = 0;
  function brushShape(r) {
    var n = 28, top = [], bot = [], i, x, taper;
    for (i = 0; i <= n; i++) {
      x = i / n * 400;
      taper = Math.min(1, i / 3, (n - i) / 2.2);
      top.push([x, 13 + (r() - .5) * 5 + (1 - taper) * 9]);
      bot.push([x, 48 + (r() - .5) * 5 - (1 - taper) * 11]);
    }
    var p = 'M' + top.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
    p += ' L405 20 L397 26 L408 31 L396 37 L404 43';
    p += ' L' + bot.reverse().map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
    p += ' L-4 41 L3 35 L-6 29 L2 22 Z';
    var streaks = [];
    for (i = 0; i < 5; i++) {
      var y = 18 + r() * 26, x0 = 300 + r() * 70;
      streaks.push({ d: 'M' + x0.toFixed(1) + ' ' + y.toFixed(1) + ' L' + (x0 + 40 + r() * 40).toFixed(1) + ' ' + (y + (r() - .5) * 3).toFixed(1), w: 1.2 + r() * 2.2, o: .35 + r() * .4 });
    }
    return { d: p, streaks: streaks };
  }
  function makeBrush(el, seed) {
    var r = rng(seed), sh = brushShape(r), id = 'bc' + (++bid);
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'brush-svg'); svg.setAttribute('viewBox', '0 0 400 60');
    svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    var html = '<defs><clipPath id="' + id + '"><rect x="-12" y="-10" height="80" width="' + (FX ? 0 : 440) + '"/></clipPath></defs><g clip-path="url(#' + id + ')"><path d="' + sh.d + '" opacity=".92"/>';
    sh.streaks.forEach(function (s) { html += '<path class="streak" d="' + s.d + '" stroke-width="' + s.w.toFixed(1) + '" opacity="' + s.o.toFixed(2) + '"/>'; });
    svg.innerHTML = html + '</g>';
    el.appendChild(svg);
    return svg.querySelector('rect');
  }
  var brushRects = new Map();
  $$('.brush').forEach(function (b, i) { brushRects.set(b, makeBrush(b, 11 + i * 7)); });

  /* ------------------------------------------------------------------ paint-edge wipes (clip-path) */
  function jagArray(seed, n, amp) {
    var r = rng(seed), out = [], p1 = r() * 6, p2 = r() * 6;
    for (var i = 0; i <= n; i++) {
      var v = Math.sin(i * .55 + p1) * .45 + Math.sin(i * 1.7 + p2) * .25 + (r() - .5) * .5;
      if (r() < .1) v -= r() * .6;
      out.push(clamp(v, -1, 1) * amp);
    }
    return out;
  }
  // returns a polygon covering the part NOT yet painted
  function wipePoly(p, dir, jag) {
    var a = 3, n = jag.length - 1, e = -a + p * (100 + 2 * a), pts = [], i;
    if (dir === 'right') {
      for (i = 0; i <= n; i++) pts.push((e + jag[i]).toFixed(2) + '% ' + (i / n * 100).toFixed(2) + '%');
      pts.push('101% 100%', '101% 0%');
    } else {
      for (i = n; i >= 0; i--) pts.push((i / n * 100).toFixed(2) + '% ' + (e + jag[i]).toFixed(2) + '%');
      pts.push('0% 101%', '100% 101%');
      pts.reverse();
    }
    return 'polygon(' + pts.join(',') + ')';
  }
  function setWipe(el, p, dir, jag) {
    var v = wipePoly(p, dir, jag);
    el.style.clipPath = v; el.style.webkitClipPath = v;
    el.style.visibility = p >= 1 ? 'hidden' : 'visible';
  }

  /* ------------------------------------------------------------------ before / after sliders */
  function initBA(el) {
    var h = $('.ba-handle', el), pos = 50, drag = false, sx = 0, sy = 0, pid = null;
    function set(p) {
      pos = clamp(p, 0, 100);
      el.style.setProperty('--pos', pos + '%');
      h.setAttribute('aria-valuenow', Math.round(pos));
      h.setAttribute('aria-valuetext', Math.round(pos) + '% before');
    }
    function at(e) { var r = el.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; }
    function touch() { el._touched = true; el.classList.add('touched'); if (el._demo) { el._demo.kill(); el._demo = null; } }
    function start(e) {
      drag = true; pid = e.pointerId; el.classList.add('dragging'); touch();
      try { el.setPointerCapture(pid); } catch (x) {}
      set(at(e));
    }
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      sx = e.clientX; sy = e.clientY; pid = e.pointerId;
      if (e.pointerType === 'mouse') { e.preventDefault(); start(e); }
    });
    el.addEventListener('pointermove', function (e) {
      if (drag) { set(at(e)); return; }
      // touch / pen: only take over for a mostly-horizontal gesture so vertical scrolling still works
      if (pid === e.pointerId && e.pointerType !== 'mouse' && e.buttons) {
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.1) start(e);
      }
    });
    function end() { drag = false; pid = null; el.classList.remove('dragging'); }
    el.addEventListener('pointerup', function (e) { if (!drag && e.pointerType !== 'mouse' && Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6) { touch(); set(at(e)); } end(); });
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    h.addEventListener('keydown', function (e) {
      var k = e.key, step = e.shiftKey ? 10 : 4;
      if (k === 'ArrowLeft' || k === 'ArrowDown') set(pos - step);
      else if (k === 'ArrowRight' || k === 'ArrowUp') set(pos + step);
      else if (k === 'Home') set(0);
      else if (k === 'End') set(100);
      else return;
      e.preventDefault(); touch();
    });
    el._set = set;
    set(50);
  }
  var sliders = $$('[data-ba]');
  sliders.forEach(initBA);
  function demo(el, delay) {
    if (!FX || el._touched || el._demoed) return;
    el._demoed = true;
    var o = { p: 50 };
    el._demo = G.to(o, {
      keyframes: [{ p: 26, duration: .75, ease: 'power2.inOut' }, { p: 72, duration: 1, ease: 'power2.inOut' }, { p: 50, duration: .7, ease: 'power2.inOut' }],
      delay: delay || 0, onUpdate: function () { el._set(o.p); }
    });
  }

  /* ------------------------------------------------------------------ nav, menu, floating CTA */
  var nav = $('#nav'), burger = $('.burger'), menu = $('#menu');
  function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  function setMenu(open) {
    d.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', !open);
    if ('inert' in menu) menu.inert = !open;
    if (open) setTimeout(function () { var a = $('a', menu); if (a) a.focus({ preventScroll: true }); }, 350);
  }
  if ('inert' in menu) menu.inert = true;
  burger.addEventListener('click', function () { setMenu(!d.classList.contains('menu-open')); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  window.addEventListener('resize', function () { if (window.innerWidth >= 1024 && d.classList.contains('menu-open')) setMenu(false); });

  var fab = $('#fab');
  if ('IntersectionObserver' in window) {
    var vis = { cta: true, quote: false };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { vis[en.target.id === 'quote' ? 'quote' : 'cta'] = en.isIntersecting; });
      fab.classList.toggle('show', !vis.cta && !vis.quote);
    }, { threshold: 0 });
    io.observe($('#hero-ctas')); io.observe($('#quote'));
  } else fab.classList.add('show');

  /* ------------------------------------------------------------------ open / closed (Windsor time, daily 8–21) */
  (function () {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      var hh = +parts.filter(function (x) { return x.type === 'hour'; })[0].value, mm = +parts.filter(function (x) { return x.type === 'minute'; })[0].value, t = hh + mm / 60;
      var el = $('#status'), txt = $('#stxt');
      if (t >= 8 && t < 21) { el.classList.add('open'); txt.textContent = 'Open now · until 9 PM'; }
      else txt.textContent = 'Closed now · opens 8 AM · text us anytime';
    } catch (e) {}
  })();

  /* ------------------------------------------------------------------ quote form -> SMS */
  $('#qform').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(e.target), name = (f.get('name') || '').trim(), phone = (f.get('phone') || '').trim(), err = $('#ferr');
    if (!name || !phone) { err.hidden = false; (name ? e.target.phone : e.target.name).focus(); return; }
    err.hidden = true;
    var body = "Hi Big House, I'd like a quote.\nName: " + name + '\nPhone: ' + phone + '\nJob: ' + f.get('job') + '\n' + (f.get('msg') || '');
    location.href = 'sms:+12265061133?&body=' + encodeURIComponent(body);
  });

  if (!FX) { if (RM) sliders.forEach(function (s) { s._touched = true; }); return; }

  /* ================================================================== animations */
  G.registerPlugin(ST);

  // hero assembly, used by both the intro and the quick entrance
  function heroIn(tl, t0, speed) {
    var s = speed || 1, heroRect = brushRects.get($('.brush-hero'));
    tl.from('.nav-in > *', { y: -28, opacity: 0, duration: .6 * s, stagger: .07 * s, ease: 'power3.out' }, t0)
      .fromTo('.nav .logo .roof', { strokeDasharray: 44, strokeDashoffset: 44 }, { strokeDashoffset: 0, duration: .7 * s, ease: 'power2.out' }, t0 + .15 * s)
      .from('.h-eyebrow', { y: 16, opacity: 0, duration: .5 * s, ease: 'power2.out' }, t0 + .05 * s)
      .from('.h1 .li', { yPercent: 150, duration: .85 * s, stagger: .1 * s, ease: 'power4.out' }, t0 + .1 * s)
      .to(heroRect, { attr: { width: 440 }, duration: .6 * s, ease: 'power2.inOut' }, t0 + .6 * s)
      .from('.h-lede', { y: 22, opacity: 0, duration: .6 * s, ease: 'power2.out' }, t0 + .3 * s)
      .from('.h-ctas .btn', { y: 22, opacity: 0, duration: .6 * s, stagger: .08 * s, ease: 'power2.out' }, t0 + .4 * s)
      .from('.h-meta', { opacity: 0, y: 10, duration: .6 * s }, t0 + .55 * s)
      .fromTo('.ba-hero', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 * s, ease: 'power3.inOut', clearProps: 'clipPath' }, t0 + .2 * s)
      .from('.ba-hero .ba-media', { scale: 1.18, duration: 1.3 * s, ease: 'power3.out', clearProps: 'transform' }, t0 + .2 * s)
      .from('.ba-hero .ba-handle, .ba-hero .ba-tag, .ba-hero .ba-hint', { opacity: 0, y: 24, duration: .5 * s, stagger: .06 * s, ease: 'back.out(1.6)' }, t0 + .95 * s)
      .add(function () { demo($('.ba-hero'), .25); }, t0 + 1.25 * s);
    return tl;
  }

  function finishIntro() {
    d.classList.remove('intro');
    var w = $('.intro-layer'); if (w) w.parentNode.removeChild(w);
    ST.refresh();
  }

  function runIntro() {
    try { sessionStorage.setItem('bh-intro', '1'); } catch (e) {}
    var wrap = $('.intro-layer'), cv = $('.intro-cv'), roller = $('.intro-roller'), nap = $('.ir-nap');
    var W = window.innerWidth, H = window.innerHeight, portrait = H > W * 1.05;
    var dpr = Math.min(window.devicePixelRatio || 1, portrait ? 1.5 : 1.75);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d');
    var buf = document.createElement('canvas'); buf.width = cv.width; buf.height = cv.height;
    var b = buf.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0);
    var r = rng(29);
    var L = (portrait ? W : H) * 1.14, k = L / 1000;   // roller cover length in px, svg units -> px
    roller.style.width = (460 * k) + 'px'; roller.style.height = (1310 * k) + 'px';

    // --- drywall surface, joints, screws
    function drawWall(tex) {
      b.fillStyle = tex ? b.createPattern(tex, 'repeat') : '#d8d3ca'; b.fillRect(0, 0, W, H);
      var vg = b.createRadialGradient(W * .5, H * .42, Math.min(W, H) * .15, W * .5, H * .5, Math.max(W, H) * .8);
      vg.addColorStop(0, 'rgba(255,255,255,.07)'); vg.addColorStop(1, 'rgba(45,35,25,.2)');
      b.fillStyle = vg; b.fillRect(0, 0, W, H);
      var seams = portrait ? [H * .36, H * .78] : [W * .34, W * .72];
      seams.forEach(function (at) {
        var bw = portrait ? 64 : 84, g = portrait ? b.createLinearGradient(0, at - bw, 0, at + bw) : b.createLinearGradient(at - bw, 0, at + bw, 0);
        g.addColorStop(0, 'rgba(240,236,228,0)'); g.addColorStop(.35, 'rgba(240,236,228,.5)'); g.addColorStop(.5, 'rgba(246,243,236,.62)'); g.addColorStop(.65, 'rgba(240,236,228,.5)'); g.addColorStop(1, 'rgba(240,236,228,0)');
        b.fillStyle = g;
        if (portrait) b.fillRect(0, at - bw, W, bw * 2); else b.fillRect(at - bw, 0, bw * 2, H);
        b.fillStyle = 'rgba(120,108,94,.12)';
        if (portrait) b.fillRect(0, at - 1, W, 1.2); else b.fillRect(at - 1, 0, 1.2, H);
      });
      var cols = portrait ? 4 : 7, rows = portrait ? 7 : 5;
      for (var i = 1; i < cols; i++) for (var j = 1; j < rows; j++) {
        var x = i * W / cols + (r() - .5) * 10, y = j * H / rows + (r() - .5) * 10;
        b.fillStyle = 'rgba(242,238,231,.75)'; b.beginPath(); b.arc(x, y, 6 + r() * 3, 0, 7); b.fill();
        b.fillStyle = 'rgba(110,100,88,.35)'; b.beginPath(); b.arc(x, y, 1.6, 0, 7); b.fill();
      }
    }
    // --- cracks + the mud that fixes them
    var cracks = [], nC = portrait ? 2 : 3;
    var spots = portrait ? [[.22, .2], [.62, .6]] : [[.16, .3], [.52, .66], [.8, .24]];
    for (var c = 0; c < nC; c++) {
      var len = Math.min(W, H) * (.26 + r() * .1), x0 = spots[c][0] * W, y0 = spots[c][1] * H, ang = (r() - .5) * 1.4 + (r() < .5 ? 0 : Math.PI / 2), pts = [[x0, y0]], seg = 16, st = len / seg;
      for (var s2 = 0; s2 < seg; s2++) { ang += (r() - .5) * .9; var pr = pts[pts.length - 1]; pts.push([pr[0] + Math.cos(ang) * st, pr[1] + Math.sin(ang) * st]); }
      var br = [pts[7]], ba = ang + 1.1;
      for (s2 = 0; s2 < 6; s2++) { ba += (r() - .5) * .8; var q = br[br.length - 1]; br.push([q[0] + Math.cos(ba) * st * .8, q[1] + Math.sin(ba) * st * .8]); }
      var e2 = pts[pts.length - 1];
      cracks.push({ pts: pts, br: br, cx: (x0 + e2[0]) / 2, cy: (y0 + e2[1]) / 2, rx: len * .6 + 40, ry: 30 + r() * 8, a: Math.atan2(e2[1] - y0, e2[0] - x0), d: c * .22 });
    }
    // --- the painted edge
    var jag = jagArray(77, 56, 1);
    var A = portrait ? 18 : 26;
    var x0r = -150 * k, x1r = (portrait ? H : W) + 380 * k;
    var stt = { mud: 0, crack: 1, e: x0r };
    var paint = 'rgba(246,242,234,';

    function poly(path, e) {
      var n = jag.length - 1, i;
      if (!portrait) {
        path.moveTo(-5, -5); path.lineTo(e + jag[0] * A, -5);
        for (i = 0; i <= n; i++) path.lineTo(e + jag[i] * A + (i % 7 === 3 ? -A * .5 : 0), i / n * H);
        path.lineTo(e + jag[n] * A, H + 5); path.lineTo(-5, H + 5);
      } else {
        path.moveTo(-5, -5); path.lineTo(W + 5, -5); path.lineTo(W + 5, e + jag[n] * A);
        for (i = n; i >= 0; i--) path.lineTo(i / n * W, e + jag[i] * A + (i % 7 === 3 ? -A * .5 : 0));
        path.lineTo(-5, e + jag[0] * A);
      }
      path.closePath();
    }
    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H); ctx.drawImage(buf, 0, 0, W, H);
      if (stt.crack > .01) {
        cracks.forEach(function (cr) {
          [cr.pts, cr.br].forEach(function (line, li) {
            ctx.globalAlpha = stt.crack;
            ctx.beginPath(); line.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
            ctx.strokeStyle = 'rgba(62,54,46,.85)'; ctx.lineWidth = li ? 1 : 1.6; ctx.lineJoin = 'round'; ctx.stroke();
            ctx.save(); ctx.translate(1, 1.2); ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = .8; ctx.stroke(); ctx.restore();
          });
        });
        ctx.globalAlpha = 1;
      }
      cracks.forEach(function (cr) {
        var s = clamp(stt.mud * 1.5 - cr.d, 0, 1);
        if (s <= 0) return;
        // two overlapping trowel passes of joint compound, feathered at the edges
        ctx.save(); ctx.translate(cr.cx, cr.cy); ctx.rotate(cr.a);
        [[0, 0, 1], [cr.rx * .18, cr.ry * .32, .82]].forEach(function (pass, pi) {
          ctx.save(); ctx.translate(pass[0] * s, pass[1]); ctx.scale(cr.rx * s * pass[2], cr.ry * 1.1);
          var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          g.addColorStop(0, 'rgba(243,240,234,.96)'); g.addColorStop(.72, 'rgba(241,237,230,.9)'); g.addColorStop(.9, 'rgba(238,234,226,.45)'); g.addColorStop(1, 'rgba(236,232,224,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
        });
        ctx.globalAlpha = .35 * s; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1;
        for (var t = -2; t <= 2; t++) { ctx.beginPath(); ctx.moveTo(-cr.rx * .7 * s, t * cr.ry * .18); ctx.lineTo(cr.rx * .7 * s, t * cr.ry * .18 + 2); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.restore();
      });
      var e = stt.e;
      if (e > -A * 2) {
        var p = new Path2D(); poly(p, e);
        ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(p);
        ctx.globalCompositeOperation = 'source-over';
        var band = (portrait ? H : W) * .24;
        var g2 = portrait ? ctx.createLinearGradient(0, e - band, 0, e + A) : ctx.createLinearGradient(e - band, 0, e + A, 0);
        g2.addColorStop(0, paint + '0)'); g2.addColorStop(.55, paint + '.7)'); g2.addColorStop(.9, paint + '.97)'); g2.addColorStop(1, 'rgba(255,252,246,1)');
        ctx.fillStyle = g2; ctx.fill(p);
      }
      // roller
      var tr, travel = e - x0r;
      if (!portrait) tr = 'translate3d(' + (e - 360 * k).toFixed(1) + 'px,' + (-.07 * H - 10 * k).toFixed(1) + 'px,0)';
      else tr = 'translate3d(' + (1010 * k - .07 * W).toFixed(1) + 'px,' + (e - 360 * k).toFixed(1) + 'px,0) rotate(90deg)';
      roller.style.transform = tr;
      if (nap) nap.setAttribute('x', (80 + (16 - (travel / k) % 16)).toFixed(2));
    }

    var tl = G.timeline({ paused: true, onUpdate: render, onComplete: finishIntro });
    tl.to(stt, { mud: 1, duration: .5, ease: 'power2.out' }, .3)
      .to(stt, { crack: 0, duration: .3, ease: 'power1.in' }, .5)
      .set(roller, { visibility: 'visible' }, .62)
      .to(stt, { e: x1r, duration: 1.4, ease: 'power1.inOut' }, .62);
    heroIn(tl, 1, 1);
    tl.to({}, { duration: .01 }, 2.9);

    function skip() { if (tl.progress() < 1) tl.progress(1); }
    wrap.addEventListener('pointerdown', skip);
    $('.intro-skip').addEventListener('click', skip);
    document.addEventListener('keydown', function onk(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { skip(); } document.removeEventListener('keydown', onk); });

    function go(tex) {
      clearTimeout(window.__bhT);                         // the intro is running: hand the safety net to the timeline
      window.__bhT = setTimeout(function () { if (tl.progress() < 1) tl.progress(1); }, 4500);
      drawWall(tex); render(); wrap.classList.add('ready'); tl.play();
    }
    var img = new Image(), done = false;
    var fire = function () { if (done) return; done = true; go(img.naturalWidth ? img : null); };
    img.onload = fire; img.onerror = fire; img.src = 'img/drywall.webp';
    if (img.complete) fire();
    setTimeout(fire, 700);
  }

  if (d.classList.contains('intro')) runIntro();
  else heroIn(G.timeline({ delay: .05 }), 0, .8);

  /* ------------------------------------------------------------------ scroll-driven painting */
  // group elements that enter in the same frame so they animate with a stagger
  function batchIn(els, play) {
    var q = [], raf = 0;
    els.forEach(function (el) {
      ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () {
        q.push(el);
        if (!raf) raf = requestAnimationFrame(function () { var b = q.slice(); q.length = 0; raf = 0; play(b); });
      } });
    });
  }
  var mm = G.matchMedia();

  // section headings: rise + brush stroke
  $$('.h2').forEach(function (h) {
    var head = h.closest('.head'), rect = brushRects.get($('.brush', h)), sub = head && $('.sub', head), eb = head && $('.eyebrow', head);
    var tl = G.timeline({ scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
    if (eb) tl.from(eb, { y: 14, opacity: 0, duration: .5, ease: 'power2.out' }, 0);
    tl.fromTo($('.h2-in', h), { clipPath: 'inset(0% 0% 100% 0%)', y: 46 }, { clipPath: 'inset(-25% -10% -45% -10%)', y: 0, duration: .95, ease: 'power3.out', clearProps: 'clipPath' }, .05);
    if (rect) tl.to(rect, { attr: { width: 440 }, duration: .7, ease: 'power2.inOut' }, .55);
    if (sub) tl.from(sub, { y: 18, opacity: 0, duration: .6, ease: 'power2.out' }, .4);
    var cnt = $('[data-count]', h); if (cnt) tl.add(countUp(cnt, 1.2), .3);
  });

  function countUp(el, dur) {
    var to = parseFloat(el.getAttribute('data-count')), dec = +el.getAttribute('data-dec') || 0, o = { v: 0 };
    el.textContent = (0).toFixed(dec);
    return G.to(o, { v: to, duration: dur || 1.4, ease: 'power2.out', onUpdate: function () { el.textContent = o.v.toFixed(dec); } });
  }

  // facts band: drywall gets a dark coat, then the numbers count in
  (function () {
    var cover = $('.facts-cover'), j = jagArray(5, 18, 2.2), o = { p: 0 };
    cover.style.display = 'block'; setWipe(cover, 0, 'right', j);
    var items = $$('.fact'), counts = $$('.facts [data-count]');
    G.set(items, { opacity: 0, y: 18 });
    var tl = G.timeline({ scrollTrigger: { trigger: '.facts', start: 'top 85%', once: true } });
    tl.to(o, { p: 1, duration: .95, ease: 'power2.inOut', onUpdate: function () { setWipe(cover, o.p, 'right', j); } })
      .to(items, { opacity: 1, y: 0, duration: .6, stagger: .08, ease: 'power2.out' }, .45);
    counts.forEach(function (c) { tl.add(countUp(c, 1.3), .5); });
  })();

  // service cards assemble from loose pieces
  var cr = rng(3);
  $$('.card').forEach(function (c, i) { G.set(c, { opacity: 0, y: 90 + cr() * 40, x: (cr() - .5) * 60, rotation: (cr() - .5) * 10, scale: .94 }); });
  batchIn($$('.card'), function (els) {
    G.to(els, { opacity: 1, y: 0, x: 0, rotation: 0, scale: 1, duration: 1, stagger: .09, ease: 'power3.out', overwrite: true });
  });

  // project photos are rolled in from bare drywall, then the slider shows itself off
  $$('.paint-in').forEach(function (box, i) {
    var cover = $('.paint-cover', box), j = jagArray(100 + i, 14, 2.6), o = { p: 0 }, ba = $('[data-ba]', box);
    if (!cover) return;
    cover.style.display = 'block'; setWipe(cover, 0, 'down', j);
    G.timeline({ scrollTrigger: { trigger: box, start: 'top 82%', once: true } })
      .to(o, { p: 1, duration: 1.15, ease: 'power2.inOut', onUpdate: function () { setWipe(cover, o.p, 'down', j); } })
      .add(function () { if (ba) demo(ba, .1); });
  });
  $$('.meta, .note').forEach(function (m) { G.from(m, { y: 26, opacity: 0, duration: .7, ease: 'power2.out', scrollTrigger: { trigger: m, start: 'top 92%', once: true } }); });

  // fresh coat rolled across the top of each coloured section (scrubbed with scroll)
  $$('.coat').forEach(function (coat, i) {
    var j = jagArray(300 + i, 10, 2.5), sec = coat.parentNode;
    coat.style.display = 'block'; setWipe(coat, 0, 'right', j);
    var mini = document.createElementNS(NS, 'svg');
    mini.setAttribute('class', 'coat-roller'); mini.setAttribute('viewBox', '0 0 80 210'); mini.setAttribute('aria-hidden', 'true');
    mini.innerHTML = '<use href="#mini-roller"/>';
    sec.appendChild(mini);
    ST.create({ trigger: sec, start: 'top bottom', end: 'top 30%', scrub: .5, onUpdate: function (self) {
      var p = self.progress; setWipe(coat, p, 'right', j);
      mini.style.left = (-3 + p * 106) + '%';
      mini.style.opacity = p <= 0 || p >= 1 ? 0 : 1;
      mini.style.display = p >= 1 ? 'none' : '';
    } });
  });

  // process steps: the rule is drawn, then the copy lands
  $$('.step').forEach(function (s, i) {
    G.timeline({ scrollTrigger: { trigger: s, start: 'top 88%', once: true }, delay: i * .12 })
      .fromTo(s, { '--rule': 0 }, { '--rule': 1, duration: .8, ease: 'power3.inOut' })
      .from(s.children, { y: 22, opacity: 0, duration: .55, stagger: .07, ease: 'power2.out' }, .25);
  });

  G.set('.quote', { y: 50, opacity: 0 });
  batchIn($$('.quote'), function (els) { G.to(els, { y: 0, opacity: 1, duration: .8, stagger: .1, ease: 'power3.out' }); });
  G.from('.info li', { x: -24, opacity: 0, duration: .6, stagger: .08, ease: 'power2.out', scrollTrigger: { trigger: '.info', start: 'top 88%', once: true } });
  G.from('.qform', { y: 50, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '.qform', start: 'top 88%', once: true } });

  // desktop-only depth: hero photo drifts slower than the page, copy lifts away
  mm.add('(min-width: 1024px)', function () {
    G.to('.ba-hero .ba-media img', { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.hero-copy', { y: -60, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  });

  window.addEventListener('load', function () { ST.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
})();
