/* Site behavior: renders the data/ sections (unless already baked in by the
   build), plus theme toggle, mobile menu, scrollspy, and footer year. */
(function () {
  'use strict';

  /* ═══════════════════════════════════════════════════════════════════
     Content rendering — every section comes from its own file in data/.

     On the deployed site the build (build.cjs) has already baked the
     content into the HTML and set data-prerendered on <html>, so we skip
     all of this. When that marker is absent (local dev, or before a build)
     we fetch the JSON and render it on the client with the SAME markup,
     via the shared renderer in js/render.js.
     ═══════════════════════════════════════════════════════════════════ */

  var R = window.SiteRender;

  function setText(selector, val) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = val || '';
  }
  function setHTML(selector, html) {
    var node = document.querySelector(selector);
    if (node) node.innerHTML = html;
  }

  function renderProfile(p) {
    if (!p) return;
    setText('[data-profile="eyebrow"]', R.typeset(p.eyebrow));
    setText('[data-profile="name"]', R.typeset(p.name));
    setText('[data-profile="role"]', R.typeset(p.role));
    setText('[data-profile="statement"]', R.typeset(p.statement));
    if (p.name) document.title = p.name + ', Mathematician';
    setHTML('#hero-bio', R.bioHTML(p));
    setHTML('#hero-tags', R.interests(p.interests));
    setHTML('#contact-list', R.contact(p));
    var cv = document.getElementById('cta-cv'); if (cv && p.cv) cv.setAttribute('href', p.cv);
    var gh = document.getElementById('cta-github'); if (gh && p.github) gh.setAttribute('href', p.github);
    var em = document.getElementById('cta-email'); if (em && p.email) em.setAttribute('href', 'mailto:' + p.email);
  }

  /* Fetch a JSON file, returning null (and logging) on any failure so one
     bad or missing file never blanks the rest of the page. */
  function getJSON(name) {
    return fetch('data/' + name + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + name); return r.json(); })
      .catch(function (err) { console.warn('Could not load data/' + name + '.json:', err.message); return null; });
  }

  function loadContent() {
    // Already baked into the HTML at build time — nothing to do.
    if (document.documentElement.hasAttribute('data-prerendered')) { flyJourney(); return; }
    if (!R) { console.warn('js/render.js not loaded; sections will be empty.'); return; }

    var files = ['profile', 'journey', 'journey-map', 'education', 'experience', 'teaching', 'publications', 'schools', 'awards', 'projects', 'certifications', 'hobbies'];
    Promise.all(files.map(getJSON)).then(function (r) {
      var d = {};
      files.forEach(function (name, i) { d[name] = r[i]; });
      var pubs = d.publications || {};

      renderProfile(d.profile);
      setHTML('[data-journey]', R.journey(d.journey, d['journey-map']));
      flyJourney();
      setHTML('[data-entries="education"]', R.entries(d.education));
      setHTML('[data-entries="experience"]', R.entries(d.experience));
      setHTML('[data-teaching]', R.teaching(d.teaching));
      setHTML('[data-articles]', R.articles(pubs.articles));
      setHTML('[data-talks]', R.talks(pubs.talks));
      setHTML('[data-schools]', R.schools(d.schools));
      setHTML('[data-awards]', R.awards(d.awards));
      setHTML('[data-cards="projects"]', R.cards(d.projects));
      setHTML('[data-certs]', R.certs(d.certifications));
      setHTML('[data-cards="hobbies"]', R.cards(d.hobbies));

      // A deep link (e.g. /#contact) jumps to the anchor before the fetched
      // content exists, so the target ends up in the wrong place. Now that
      // everything is on the page, scroll to it for real — and re-align as
      // images finish loading and shift the layout underneath it.
      if (location.hash.length > 1) {
        var scrollToHash = function () {
          var target = document.getElementById(location.hash.slice(1));
          if (target) target.scrollIntoView();
        };
        scrollToHash();
        var imgs = document.querySelectorAll('img');
        for (var n = 0; n < imgs.length; n++) {
          if (!imgs[n].complete) imgs[n].addEventListener('load', scrollToHash, { once: true });
        }
      }
    });
  }

  /* ── Journey map ────────────────────────────────────────────────
     Flies the plane along the legs in order, pausing at each stop and
     lighting up that stop's card and city. Hovering a card lights its
     city too. Without this (no JS, reduced motion) the map is static. */
  function flyJourney() {
    var svg = document.querySelector('.journey-map');
    if (!svg) return;
    var plane = svg.querySelector('.journey-plane');
    var cards = document.querySelectorAll('.journey-stop');
    var cityOf = function (id) { return svg.querySelector('.journey-city[data-city="' + id + '"]'); };

    Array.prototype.forEach.call(cards, function (card) {
      var city = cityOf(card.getAttribute('data-city'));
      if (!city) return;
      card.addEventListener('pointerenter', function () { city.classList.add('is-active'); });
      card.addEventListener('pointerleave', function () { if (card !== current) city.classList.remove('is-active'); });
    });

    if (!plane || !cards.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var legs = {};
    Array.prototype.forEach.call(svg.querySelectorAll('.journey-leg'), function (leg) {
      legs[leg.getAttribute('data-from')] = { path: leg, len: leg.getTotalLength() };
    });

    var PAUSE = 1800, SPEED = 0.11;   // ms at each stop; map units per ms in flight
    var current = null, stop = 0, since = null, visible = false;

    function arrive(i) {
      if (current) {
        current.classList.remove('is-active');
        var old = cityOf(current.getAttribute('data-city'));
        if (old) old.classList.remove('is-active');
      }
      current = cards[i];
      current.classList.add('is-active');
      var city = cityOf(current.getAttribute('data-city'));
      if (city) city.classList.add('is-active');
    }

    function frame(now) {
      if (!visible) { since = null; return; }
      if (since === null) since = now;
      var t = now - since, leg = legs[stop];
      var flight = leg ? leg.len / SPEED : 0;
      if (t >= PAUSE + flight) {
        stop = (stop + 1) % cards.length;
        since = now;
        arrive(stop);
      } else if (leg && t > PAUSE) {
        // Ease in and out of each flight.
        var u = (t - PAUSE) / flight;
        var d = (u * u * (3 - 2 * u)) * leg.len;
        var p = leg.path.getPointAtLength(d), q = leg.path.getPointAtLength(Math.min(leg.len, d + 1));
        var ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        plane.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
      }
      requestAnimationFrame(frame);
    }

    svg.classList.add('is-flying');
    arrive(0);
    // Only animate while the map is on screen.
    new IntersectionObserver(function (entries) {
      var was = visible;
      visible = entries[0].isIntersecting;
      if (visible && !was) requestAnimationFrame(frame);
    }).observe(svg);
  }

  loadContent();

  /* ── Theme toggle ── */
  var themeToggle = document.getElementById('theme-toggle');
  themeToggle.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
  });

  /* ── Mobile menu ── */
  var navToggle = document.getElementById('nav-toggle');
  var navMenu = document.getElementById('nav-menu');

  navToggle.addEventListener('click', function () {
    var open = navMenu.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
  });

  /* Close the menu after choosing a section */
  navMenu.addEventListener('click', function (event) {
    if (event.target.closest('a')) {
      navMenu.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ── Scrollspy: highlight the nav link of the section in view ── */
  var links = navMenu.querySelectorAll('a[href^="#"]');
  var byId = {};
  links.forEach(function (link) {
    byId[link.getAttribute('href').slice(1)] = link;
  });

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      links.forEach(function (link) { link.classList.remove('active'); });
      var link = byId[entry.target.id];
      if (link) link.classList.add('active');
    });
  }, { rootMargin: '-30% 0px -60% 0px' });

  Object.keys(byId).forEach(function (id) {
    var section = document.getElementById(id);
    if (section) observer.observe(section);
  });

  /* ── Footer year ── */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ── Chemotaxis background ──────────────────────────────────────
     A field of amoeboid cells that crawl up a Gaussian attractant
     gradient centred on the pointer, with soft steric repulsion so
     membranes deform against each other instead of overlapping.
     Purely decorative and behind all content. The membrane takes the
     --color-cell token and the nucleus --color-cell-nucleus (css/tokens.css),
     re-read whenever the light/dark theme changes. */
  (function cells() {
    var canvas = document.getElementById('cell-bg');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var rand = function (a, b) { return a + Math.random() * (b - a); };
    var W = function () { return canvas.clientWidth; };
    var H = function () { return canvas.clientHeight; };

    function sizeCanvas() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    sizeCanvas();

    // Density scales with the viewport area, kept in a sensible band.
    var count = Math.round(Math.min(90, Math.max(24, (W() * H()) / 22000)));
    var strength = 0.8;

    // Colours come from the theme tokens, so the cells follow light and dark.
    var ink = '', nucleusInk = '';
    function readColours() {
      var cs = getComputedStyle(document.documentElement);
      ink = cs.getPropertyValue('--color-cell').trim();
      nucleusInk = cs.getPropertyValue('--color-cell-nucleus').trim() || ink;
    }
    readColours();
    new MutationObserver(function () { readColours(); if (reduce) tick(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    var cells = [];
    for (var i = 0; i < count; i++) {
      var lobes = 7;
      var wob = [];
      for (var w = 0; w < lobes; w++) wob.push({ a: rand(0.04, 0.11), f: rand(0.4, 1.1), p: rand(0, Math.PI * 2) });
      cells.push({
        x: rand(0, W()), y: rand(0, H()),
        vx: rand(-0.2, 0.2), vy: rand(-0.2, 0.2),
        r: rand(7, 17), speed: rand(0.25, 0.75),
        phase: rand(0, Math.PI * 2), wob: wob, lobes: lobes, contacts: []
      });
    }

    var target = { x: -1e4, y: -1e4, active: false };
    window.addEventListener('pointermove', function (ev) {
      var rect = canvas.getBoundingClientRect();
      target.x = ev.clientX - rect.left;
      target.y = ev.clientY - rect.top;
      target.active = true;
    }, { passive: true });

    window.addEventListener('resize', sizeCanvas);

    var t = 0;
    function tick() {
      t += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;

      var sigma = Math.min(W(), H()) * 0.55;
      var k, j, q;

      // Steric repulsion + per-cell contact list (for membrane flattening).
      for (k = 0; k < cells.length; k++) cells[k].contacts = [];
      for (k = 0; k < cells.length; k++) {
        var a = cells[k];
        for (j = k + 1; j < cells.length; j++) {
          var b = cells[j];
          var dx = b.x - a.x, dy = b.y - a.y;
          var rsum = (a.r + b.r) * 1.02;
          if (Math.abs(dx) > rsum || Math.abs(dy) > rsum) continue;
          var d = Math.hypot(dx, dy) + 1e-4;
          if (d > rsum) continue;
          var ov = (rsum - d) / rsum;
          var nx = dx / d, ny = dy / d;
          var push = ov * 0.55;
          a.vx -= nx * push; a.vy -= ny * push;
          b.vx += nx * push; b.vy += ny * push;
          a.contacts.push({ ang: Math.atan2(dy, dx), amt: ov });
          b.contacts.push({ ang: Math.atan2(-dy, -dx), amt: ov });
        }
      }

      for (k = 0; k < cells.length; k++) {
        var c = cells[k];
        // Chemotactic drift up the gradient of a Gaussian attractant.
        if (target.active) {
          var gx = target.x - c.x, gy = target.y - c.y;
          var gd = Math.hypot(gx, gy) + 1e-3;
          var g = Math.exp(-(gd * gd) / (2 * sigma * sigma)) * (gd / (sigma * 0.6));
          var chi = 0.09 * Math.min(1.4, g);
          c.vx += (gx / gd) * chi;
          c.vy += (gy / gd) * chi;
        }
        // Run-and-tumble noise, capped to the cell's top speed.
        c.vx += rand(-0.05, 0.05);
        c.vy += rand(-0.05, 0.05);
        var sp = Math.hypot(c.vx, c.vy) + 1e-6;
        var max = c.speed;
        if (sp > max) { c.vx = (c.vx / sp) * max; c.vy = (c.vy / sp) * max; }
        c.x += c.vx; c.y += c.vy;
        // Wrap around the edges.
        var m = 40;
        if (c.x < -m) c.x = W() + m; else if (c.x > W() + m) c.x = -m;
        if (c.y < -m) c.y = H() + m; else if (c.y > H() + m) c.y = -m;

        var heading = Math.atan2(c.vy, c.vx);
        var stretch = 1 + Math.min(0.6, (Math.hypot(c.vx, c.vy) / max) * 0.55);

        // Amoeboid outline: perturbed radius, elongated along the heading.
        var N = 30;
        var pts = [];
        for (var n = 0; n < N; n++) {
          var ang = (n / N) * Math.PI * 2;
          var def = 0;
          for (j = 0; j < c.lobes; j++) {
            var wv = c.wob[j];
            def += wv.a * Math.sin((j + 2) * ang + t * wv.f * 2.2 + wv.p + c.phase);
          }
          var lead = 0.18 * Math.cos(ang - heading) * Math.min(1, Math.hypot(c.vx, c.vy) / max);
          var squash = 0;
          for (q = 0; q < c.contacts.length; q++) {
            var ct = c.contacts[q];
            var da = ang - ct.ang;
            da = Math.atan2(Math.sin(da), Math.cos(da));
            var cw = Math.max(0, Math.cos(da));
            squash += ct.amt * cw * cw * 0.85;
          }
          var rr = c.r * (1 + def * 0.5 + lead - Math.min(0.45, squash));
          var ex = Math.cos(ang) * rr * stretch;
          var ey = Math.sin(ang) * rr / stretch;
          pts.push([
            c.x + ex * Math.cos(heading) - ey * Math.sin(heading),
            c.y + ex * Math.sin(heading) + ey * Math.cos(heading)
          ]);
        }
        // Smooth closed outline through the perturbed points.
        var mid = function (p, r) { return [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2]; };
        ctx.beginPath();
        var m0 = mid(pts[N - 1], pts[0]);
        ctx.moveTo(m0[0], m0[1]);
        for (n = 0; n < N; n++) {
          var cur = pts[n], nxt = pts[(n + 1) % N];
          var mm = mid(cur, nxt);
          ctx.quadraticCurveTo(cur[0], cur[1], mm[0], mm[1]);
        }
        ctx.closePath();
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.06 * strength;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.2 * strength;
        ctx.stroke();
        // Nucleus.
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = nucleusInk;
        ctx.globalAlpha = 0.3 * strength;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (!reduce) requestAnimationFrame(tick);
    }
    tick();
  })();
})();
