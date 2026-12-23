(function () {
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }

  /* ---- split word-highlight paragraphs (Bay Balcony style) ---- */
  var wordBlocks = $('[data-words]').map(function (el) {
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    var sr = d.createElement('span'); sr.className = 'sr'; sr.textContent = text;
    var vis = d.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach(function (w) {
      var s = d.createElement('span'); s.className = 'w'; s.setAttribute('data-w', w); s.textContent = w;
      if (rm) s.classList.add('on');
      vis.appendChild(s);
    });
    el.textContent = ''; el.appendChild(sr); el.appendChild(vis);
    return { el: el, words: $('.w', vis) };
  });
  function updateWords() {
    var vh = window.innerHeight;
    wordBlocks.forEach(function (b) {
      var r = b.el.getBoundingClientRect();
      var p = (vh * 0.82 - r.top) / (r.height + vh * 0.3);
      p = Math.max(0, Math.min(1, p));
      var n = Math.round(p * b.words.length);
      b.words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
    });
  }

  /* ---- header shrink + progress bar ---- */
  var hdr = $('.site-header')[0], bar = $('.progress')[0], ticking = false;
  function onScroll() {
    var y = window.pageYOffset, h = root.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (h > 0 ? y / h : 0) + ')';
    if (hdr) hdr.classList.toggle('scrolled', y > 40);
    if (!rm) updateWords();
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---- close the phone menu after a tap on an on-page link ---- */
  $('.site-header nav a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function () { d.getElementById('nav-toggle').checked = false; });
  });

  /* ---- scroll reveal ---- */
  var sel = '.section .wrap > .sec-title, .section .wrap > .sub, .section .wrap > p, .section .wrap > h2, ' +
            '.section .wrap > ul, .section .wrap > details, .section .wrap > .video, .prose > details, ' +
            '.cards > *, .stats > *, .cols > *, .two > *';
  var items = $(sel).filter(function (el) { return !el.closest('.hero'); });
  items.forEach(function (el) {
    var sibs = Array.prototype.slice.call(el.parentNode.children);
    el.style.setProperty('--d', Math.min(sibs.indexOf(el) * 0.09, 0.45) + 's');
    el.classList.add('rv');
  });
  if ('IntersectionObserver' in window && !rm) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---- count-up numbers ---- */
  var counters = $('[data-count]');
  function fmt(n, el) {
    return (el.dataset.prefix || '') + Math.round(n).toLocaleString('en-US') + (el.dataset.suffix || '');
  }
  function run(el) {
    var end = parseFloat(el.dataset.count), t0 = null, dur = 1600;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(end * e, el);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !rm) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { run(e.target); co.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { el.textContent = fmt(0, el); co.observe(el); });
  }


  /* ---- stat visuals: fill on scroll ---- */
  var vizs = $('[data-viz]');
  if ('IntersectionObserver' in window && !rm) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('go'); vo.unobserve(e.target); } });
    }, { threshold: 0.4 });
    vizs.forEach(function (v) { vo.observe(v); });
  } else { vizs.forEach(function (v) { v.classList.add('go'); }); }

  /* ---- connected-network canvas (Recruiting hero) ---- */
  $('canvas.net').forEach(function (cv) {
    var hero = cv.parentNode, ctx = cv.getContext('2d'), nodes = [], W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var mouse = { x: -999, y: -999, on: false }, running = false, labels = ['Procurement', 'Supply Chain', 'Operations', 'Plant Mgmt', 'Logistics', 'Purchasing', 'Director', 'VP'];
    function size() {
      var r = hero.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.max(26, Math.min(86, Math.round(W * H / 14000)));
      nodes = [];
      for (var i = 0; i < n; i++) nodes.push({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
        r: i < labels.length ? 4.2 : 2 + Math.random() * 1.6, label: i < labels.length ? labels[i] : null
      });
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      var link = Math.min(150, W / 7), i, j, a, b, dx, dy, d;
      for (i = 0; i < nodes.length; i++) {
        a = nodes[i];
        if (!rm) {
          a.x += a.vx; a.y += a.vy;
          if (a.x < -20) a.x = W + 20; else if (a.x > W + 20) a.x = -20;
          if (a.y < -20) a.y = H + 20; else if (a.y > H + 20) a.y = -20;
          if (mouse.on) {
            dx = mouse.x - a.x; dy = mouse.y - a.y; d = Math.sqrt(dx * dx + dy * dy);
            if (d < 190 && d > 1) { var f = (1 - d / 190) * .9; a.x += dx / d * f; a.y += dy / d * f; }
          }
        }
      }
      for (i = 0; i < nodes.length; i++) for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j]; dx = a.x - b.x; dy = a.y - b.y; d = Math.sqrt(dx * dx + dy * dy);
        if (d < link) { ctx.strokeStyle = 'rgba(160,230,190,' + (0.34 * (1 - d / link)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
      if (mouse.on) for (i = 0; i < nodes.length; i++) {
        a = nodes[i]; dx = a.x - mouse.x; dy = a.y - mouse.y; d = Math.sqrt(dx * dx + dy * dy);
        if (d < 200) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - d / 200)).toFixed(3) + ')'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(a.x, a.y); ctx.stroke(); }
      }
      ctx.font = '600 11px Albert Sans, sans-serif'; ctx.textBaseline = 'middle';
      for (i = 0; i < nodes.length; i++) {
        a = nodes[i]; var near = mouse.on && Math.hypot(a.x - mouse.x, a.y - mouse.y) < 130;
        ctx.fillStyle = a.label ? (near ? '#ffffff' : '#8be3ae') : (near ? '#ffffff' : 'rgba(190,240,210,.85)');
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r + (near ? 1.6 : 0), 0, 6.283); ctx.fill();
        if (a.label) { ctx.fillStyle = near ? '#fff' : 'rgba(255,255,255,.6)'; ctx.fillText(a.label.toUpperCase(), a.x + 10, a.y); }
      }
    }
    function loop() { if (!running) return; draw(); requestAnimationFrame(loop); }
    size(); draw();
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true; });
    hero.addEventListener('pointerleave', function () { mouse.on = false; });
    window.addEventListener('resize', function () { size(); draw(); });
    if (!rm && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !running) { running = true; loop(); } else if (!v) running = false; }).observe(hero);
    }
  });


  /* ---- payroll flow hero + HR compliance shield ---- */
  (function () {
    var NS = 'http://www.w3.org/2000/svg', fh = document.querySelector('[data-flow]'), sh = document.querySelector('[data-shield]');
    var STEPS = [['Submit Salaries or Hours', 'Sent to payroll'], ['Approve', 'Manager review'], ['Taxes', 'Calculated & filed'], ['Direct deposit', 'Paid on time']];
    function vis(el, on) { new IntersectionObserver(function (es) { on(es[0].isIntersecting); }).observe(el); }
    if (fh) {
      var svg = fh.querySelector('.flow-svg'), trk = svg.querySelector('.f-track'), L = trk.getTotalLength();
      var nodes = svg.querySelector('.f-nodes'), cards = svg.querySelector('.f-cards'), pop = svg.querySelector('.f-pop');
      var NP = STEPS.map(function (n, i) {
        var p = trk.getPointAtLength(L * i / 3), g = document.createElementNS(NS, 'g');
        g.innerHTML = '<circle r="36" fill="' + (i === 3 ? '#0c9c4c' : '#12306b') + '"/><text class="f-num" y="9">' + (i === 3 ? '$' : i + 1) + '</text><text class="f-lab" y="72"></text><text class="f-sub" y="92"></text>';
        g.querySelector('.f-lab').textContent = n[0]; g.querySelector('.f-sub').textContent = n[1];
        g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')'); nodes.appendChild(g); return { p: p, g: g, pulse: 0 };
      });
      var C = []; for (var i = 0; i < 7; i++) {
        var r = document.createElementNS(NS, 'rect'); r.setAttribute('width', 30); r.setAttribute('height', 20); r.setAttribute('rx', 5);
        r.setAttribute('fill', '#fff'); r.setAttribute('stroke', '#0c9c4c'); r.setAttribute('stroke-width', 3); cards.appendChild(r); C.push({ r: r, s: i / 7 });
      }
      var boost = 0, amt = 0, running = false, last = 0;
      function place() { C.forEach(function (c) { var q = trk.getPointAtLength(L * c.s); c.r.setAttribute('transform', 'translate(' + (q.x - 15) + ' ' + (q.y - 10) + ')'); }); }
      place();
      if (!rm) {
        fh.addEventListener('pointermove', function (e) {
          var m = svg.getScreenCTM(); if (!m) return; var y = (e.clientY - m.f) / m.d;
          boost = Math.max(0, 1 - Math.abs(y - 200) / 220);
        });
        fh.addEventListener('pointerleave', function () { boost = 0; });
        var loop = function (now) {
          if (!running) return; var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
          var sp = 0.07 + 0.09 * boost;
          C.forEach(function (c) {
            var prev = c.s; c.s += sp * dt; if (c.s > 1) c.s -= 1;
            NP.forEach(function (n, i) { var t = i / 3; if ((prev < t && c.s >= t) || (i === 0 && c.s < prev)) { n.pulse = 1; if (i === 3) amt = 1; } });
          });
          place();
          NP.forEach(function (n) { n.pulse *= 0.93; n.g.setAttribute('transform', 'translate(' + n.p.x + ' ' + n.p.y + ') scale(' + (1 + 0.25 * n.pulse).toFixed(3) + ')'); });
          amt *= 0.985;
          if (amt > 0.05) { pop.textContent = '+$1,895.60'; pop.setAttribute('x', NP[3].p.x - 30); pop.setAttribute('y', NP[3].p.y - 62 - 30 * (1 - amt)); pop.setAttribute('opacity', Math.min(1, amt * 1.5)); } else { pop.textContent = ''; }
          requestAnimationFrame(loop);
        };
        vis(fh, function (on) { if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!on) running = false; });
      }
    }
    if (sh) {
      var ps = [].slice.call(sh.querySelectorAll('.pill')), ck = sh.querySelector('.ck'), bd = sh.querySelector('.badge'), sv = sh.querySelector('.shield');
      var done = function () { ps.forEach(function (p) { p.classList.add('ok'); }); ck.style.strokeDashoffset = 0; bd.classList.add('in'); };
      if (rm) { done(); } else {
        var t0 = 0, on = false, forced = [], cyc = -1, CYCLE = 8;
        ps.forEach(function (p, i) { p.addEventListener('pointerenter', function () { forced[i] = true; p.classList.add('ok'); }); });
        var tick = function (now) {
          if (!on) return; var el = (now - t0) / 1000, n = Math.floor(el / CYCLE), c = el - n * CYCLE;
          if (n !== cyc) { cyc = n; forced = []; }
          ps.forEach(function (p, i) { p.classList.toggle('ok', !!forced[i] || c > 0.5 + i * 0.35); });
          var k = Math.max(0, Math.min(1, (c - 2.6) / 0.6)); ck.style.strokeDashoffset = 100 * (1 - k * k * (3 - 2 * k));
          bd.classList.toggle('in', c > 3.1); requestAnimationFrame(tick);
        };
        vis(sh, function (v) { if (v && !on) { on = true; t0 = performance.now(); cyc = -1; requestAnimationFrame(tick); } else if (!v) on = false; });
        sh.addEventListener('pointermove', function (e) {
          var r = sv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          sv.style.setProperty('--ry', Math.max(-30, Math.min(30, (e.clientX - cx) / 14)).toFixed(1) + 'deg');
          sv.style.setProperty('--rx', Math.max(-25, Math.min(25, -(e.clientY - cy) / 12)).toFixed(1) + 'deg');
        });
        sh.addEventListener('pointerleave', function () { sv.style.setProperty('--ry', '0deg'); sv.style.setProperty('--rx', '0deg'); });
      }
    }
  })();


  /* ---- benefits wheel hero ---- */
  (function () {
    var wh = document.querySelector('[data-wheel]'); if (!wh) return;
    var NS = 'http://www.w3.org/2000/svg', IT = JSON.parse(wh.getAttribute('data-items')), svg = wh.querySelector('.wheel');
    var lines = svg.querySelector('.w-lines'), nodes = svg.querySelector('.w-nodes'), ctr = svg.querySelector('.w-center');
    var CX = 320, CY = 320, R = 225, N = IT.length, act = 0, ang = 0, cur = null, last = 0, running = false, hold = 0;
    var ln = [], gs = [];
    IT.forEach(function (it, i) {
      var l = document.createElementNS(NS, 'line'); l.setAttribute('stroke', '#8be3ae'); l.setAttribute('stroke-opacity', '.35'); l.setAttribute('stroke-width', '2'); lines.appendChild(l); ln.push(l);
      var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'w-node');
      g.addEventListener('pointerenter', function () { act = i; hold = 4; });
      g.addEventListener('click', function () { act = i; hold = 4; draw(); });
      nodes.appendChild(g); gs.push(g);
    });
    ctr.innerHTML = '<circle cx="' + CX + '" cy="' + CY + '" r="112" fill="#fff"/><text class="c-t" x="' + CX + '" y="' + (CY - 6) + '" text-anchor="middle" font-size="28" font-weight="700" fill="#12306b"></text><text class="c-d" x="' + CX + '" text-anchor="middle" font-size="15" font-weight="500" fill="#4a5a53"></text>';
    var ct = ctr.querySelector('.c-t'), cd = ctr.querySelector('.c-d');
    function wrap(str, max) { var w = str.split(' '), out = [], line = ''; w.forEach(function (x) { if ((line + ' ' + x).trim().length > max) { out.push(line); line = x; } else line = (line + ' ' + x).trim(); }); out.push(line); return out; }
    function draw() {
      IT.forEach(function (it, i) {
        var a = ang + i * Math.PI * 2 / N - Math.PI / 2, x = CX + R * Math.cos(a), y = CY + R * Math.sin(a), on = i === act, r = on ? 62 : 46;
        ln[i].setAttribute('x1', CX); ln[i].setAttribute('y1', CY); ln[i].setAttribute('x2', x); ln[i].setAttribute('y2', y);
        var lab = it[0].length > 9 ? it[0].replace(' & ', ' &\n').split('\n') : [it[0]];
        var tx = lab.map(function (s, k) { return '<tspan x="' + x + '" dy="' + (k ? 17 : (lab.length > 1 ? -4 : 6)) + '">' + s.replace('&', '&amp;') + '</tspan>'; }).join('');
        g_set(gs[i], '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (on ? '#0c9c4c' : '#fff') + '"' + (on ? ' stroke="#8be3ae" stroke-width="4"' : '') + '/><text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + (on ? 17 : 15) + '" font-weight="700" fill="' + (on ? '#fff' : '#12306b') + '">' + tx + '</text>');
      });
      ct.textContent = IT[act][0];
      var ls = wrap(IT[act][1], 24); cd.innerHTML = ls.map(function (s, k) { return '<tspan x="' + CX + '" y="' + (CY + 24 + k * 19) + '">' + s + '</tspan>'; }).join('');
    }
    function g_set(g, h) { g.innerHTML = h; }
    draw();
    function toSvg(e) { var m = svg.getScreenCTM(); return m ? { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d } : null; }
    if (!rm) {
      svg.addEventListener('pointermove', function (e) {
        cur = toSvg(e); if (!cur) return; var best = act, bd = 1e9;
        IT.forEach(function (it, i) { var a = ang + i * Math.PI * 2 / N - Math.PI / 2, d = Math.hypot(CX + R * Math.cos(a) - cur.x, CY + R * Math.sin(a) - cur.y); if (d < bd) { bd = d; best = i; } });
        if (best !== act) { act = best; } hold = 4;
      });
      svg.addEventListener('pointerleave', function () { cur = null; });
      var acc = 0;
      var loop = function (now) {
        if (!running) return; var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
        ang += dt * 0.12;
        if (hold > 0) hold -= dt; else { acc += dt; if (acc > 2.6) { acc = 0; act = (act + 1) % N; } }
        draw(); requestAnimationFrame(loop);
      };
      new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!v) running = false; }).observe(wh);
    }
  })();


  /* ---- insurance hero parallax ---- */
  (function () {
    var h = document.querySelector('[data-insure]'); if (!h || rm) return;
    h.addEventListener('pointermove', function (e) {
      var r = h.getBoundingClientRect();
      h.style.setProperty('--px', (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
      h.style.setProperty('--py', (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
    });
    h.addEventListener('pointerleave', function () { h.style.setProperty('--px', 0); h.style.setProperty('--py', 0); });
  })();


  /* ---- privacy hero: dots become a lock ---- */
  (function () {
    var hero = document.querySelector('[data-lock]'); if (!hero) return;
    var cv = hero.querySelector('.lockcv'), ctx = cv.getContext('2d'), COL = ['#12306b', '#0c9c4c', '#3b6fd4', '#f4a62a'];
    var P = [], mx = -999, my = -999, W = 0, H = 0, S = 1, running = false, t0 = 0, last = 0;
    for (var gx = -150; gx <= 150; gx += 15) for (var gy = -80; gy <= 280; gy += 15) {
      var inB = Math.abs(gx) < 132 && gy >= 40 && gy <= 275, r = Math.hypot(gx, gy - 40);
      var inS = gy <= 44 && r > 70 && r < 96, inL = gy > 40 && gy < 60 && Math.abs(gx) > 70 && Math.abs(gx) < 96;
      var key = Math.hypot(gx, gy - 140) < 24 || (Math.abs(gx) < 9 && gy > 140 && gy < 200);
      if ((inB || inS || inL) && !key) P.push({ ux: gx, uy: gy - 100, x: 0, y: 0, vx: 0, vy: 0, c: COL[(Math.random() * 4) | 0], d: Math.random() * 1.4, ready: false });
    }
    function size() {
      var dpr = Math.min(2, window.devicePixelRatio || 1), b = cv.getBoundingClientRect(); W = b.width; H = b.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.min(W * 0.88 / 300, H * 0.9 / 380);
      P.forEach(function (d) { d.hx = W / 2 + d.ux * S; d.hy = H / 2 + d.uy * S; if (!d.ready) { d.x = rm ? d.hx : Math.random() * W; d.y = rm ? d.hy : Math.random() * H; d.ready = true; } });
    }
    size(); window.addEventListener('resize', size);
    function draw(now) {
      if (!running && !rm) return; var el = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      P.forEach(function (d) {
        if (rm) { d.x = d.hx; d.y = d.hy; } else {
          var k = Math.max(0, Math.min(1, (el - d.d) / 1.0)); k = k * k * (3 - 2 * k);
          var ax = (d.hx - d.x) * 0.085 * k, ay = (d.hy - d.y) * 0.085 * k, dx = d.x - mx, dy = d.y - my, dd = Math.hypot(dx, dy), R = 130 * S / 1.1;
          if (dd < R && dd > 0.01) { var f = (R - dd) / R; ax += dx / dd * f * 3.2; ay += dy / dd * f * 3.2; }
          d.vx = (d.vx + ax) * 0.86; d.vy = (d.vy + ay) * 0.86; d.x += d.vx; d.y += d.vy;
        }
        ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(d.x, d.y, 5.6 * S, 0, 7); ctx.fill();
      });
      if (!rm) requestAnimationFrame(draw);
    }
    if (rm) { draw(0); return; }
    hero.addEventListener('pointermove', function (e) { var b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; });
    hero.addEventListener('pointerleave', function () { mx = my = -999; });
    new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !running) { running = true; t0 = performance.now(); requestAnimationFrame(draw); } else if (!v) running = false; }).observe(hero);
  })();

  if (rm || !fine) return;

  /* ---- hero: photo follows the cursor + soft spotlight ---- */
  $('.hero').forEach(function (h) {
    var raf = 0;
    h.addEventListener('pointermove', function (e) {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var r = h.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        h.style.setProperty('--px', (x - 0.5).toFixed(3));
        h.style.setProperty('--py', (y - 0.5).toFixed(3));
        h.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        h.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        /* clouds drift away from the cursor, birds flee it */
        var els = h.querySelectorAll('.push');
        for (var i = 0; i < els.length; i++) {
          var el = els[i], b = el.getBoundingClientRect();
          var dx = (b.left + b.width / 2) - e.clientX, dy = (b.top + b.height / 2) - e.clientY;
          var d = Math.sqrt(dx * dx + dy * dy) || 1, reach = parseFloat(el.getAttribute('data-reach')) || 320;
          var f = Math.max(0, 1 - d / reach), s = (parseFloat(el.getAttribute('data-push')) || 60) * f * f * 2;
          el.style.setProperty('--pushx', (dx / d * s).toFixed(1) + 'px');
          el.style.setProperty('--pushy', (dy / d * s * 0.6).toFixed(1) + 'px');
        }
      });
    });
    h.addEventListener('pointerleave', function () {
      h.style.setProperty('--px', 0); h.style.setProperty('--py', 0);
      h.querySelectorAll('.push').forEach(function (el) { el.style.setProperty('--pushx', '0px'); el.style.setProperty('--pushy', '0px'); });
    });
  });

  /* ---- cards: tilt toward the cursor + glow ---- */
  $('.card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg');
      c.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg');
      c.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    c.addEventListener('pointerleave', function () {
      c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg');
    });
  });

  /* ---- buttons: gentle magnetic pull ---- */
  $('.btn').forEach(function (b) {
    b.addEventListener('pointermove', function (e) {
      var r = b.getBoundingClientRect();
      b.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5) * 10 + 'px');
      b.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5) * 8 + 'px');
    });
    b.addEventListener('pointerleave', function () {
      b.style.setProperty('--tx', '0px'); b.style.setProperty('--ty', '0px');
    });
  });

  /* ---- people dots swell around the cursor ---- */
  $('.viz.people').forEach(function (g) {
    var dots = $('i', g), raf = 0, pos = null;
    function upd() {
      raf = 0;
      dots.forEach(function (dot) {
        var r = dot.getBoundingClientRect(), dx = r.left + r.width / 2 - pos.x, dy = r.top + r.height / 2 - pos.y;
        var f = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 70);
        dot.style.setProperty('--s', (1 + f * 1.1).toFixed(2));
        dot.classList.toggle('lit', f > .25);
      });
    }
    g.addEventListener('pointermove', function (e) { pos = { x: e.clientX, y: e.clientY }; if (!raf) raf = requestAnimationFrame(upd); });
    g.addEventListener('pointerleave', function () { dots.forEach(function (dot) { dot.style.setProperty('--s', 1); dot.classList.remove('lit'); }); });
  });

  /* ---- closer: floating chips follow the cursor; footer wordmark lights up under it ---- */
  $('.closer').forEach(function (s) {
    s.addEventListener('pointermove', function (e) {
      var r = s.getBoundingClientRect();
      s.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
      s.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
    });
    s.addEventListener('pointerleave', function () { s.style.setProperty('--px', 0); s.style.setProperty('--py', 0); });
  });
  $('.site-foot').forEach(function (f) {
    var w = f.querySelector('.wm');
    f.addEventListener('pointermove', function (e) {
      var r = w.getBoundingClientRect();
      w.style.setProperty('--wx', (e.clientX - r.left) + 'px'); w.style.setProperty('--wy', (e.clientY - r.top) + 'px');
    });
  });
})();
