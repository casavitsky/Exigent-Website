/* Contact forms: send to /api/contact and show the result on the page. */
(function () {
  document.querySelectorAll('form[data-contact]').forEach(function (f) {
    var st = f.querySelector('[role="status"]'), b = f.querySelector('button[type="submit"]');
    var bad = 'Something went wrong. Please call 727.634.0660 or email info@exigenthr.com.';
    function say(t, strong) { st.textContent = t; st.style.fontSize = strong ? '16px' : ''; st.style.fontWeight = strong ? '600' : ''; }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      b.disabled = true; say('Sending\u2026');
      fetch(f.getAttribute('action'), { method: 'POST', body: new FormData(f) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (x) {
          if (x.ok) { f.reset(); say('Thank you. We got your message and will reply soon.', true); }
          else say((x.d && x.d.error) || bad, true);
        })
        .catch(function () { say(bad, true); })
        .then(function () { b.disabled = false; try { window.turnstile.reset(f.querySelector('.cf-turnstile')); } catch (_) {} });
    });
  });
})();
