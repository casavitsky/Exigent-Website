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
})();
