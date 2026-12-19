/* UpLife Painting — mobile nav, scroll reveal, gallery lightbox, form stub.
   No dependencies. Loaded with `defer` from every page. */
(function () {
  'use strict';

  /* ---- first-party estimate attribution and analytics-ready events ----
     No tracking ID, query string, form values or personal details are sent to
     analytics. Session-only source attribution is delivered with real leads. */
  function publicPath() {
    var p = location.pathname.replace(/\/index(?:\.html)?$/, '/').replace(/\.html$/, '');
    return /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*\/?$/i.test(p) && !p.startsWith('//') ? p : 'unknown';
  }
  function safeLabel(v) {
    return typeof v === 'string' && /^[a-z0-9_.-]{1,80}$/i.test(v) ? v : '';
  }
  function sessionAttribution() {
    var result = { landing_page: publicPath(), traffic_source: 'direct_or_unknown', traffic_medium: 'unknown' };
    try {
      var stored = JSON.parse(sessionStorage.getItem('uplife_source_v1') || 'null');
      var params = new URLSearchParams(location.search);
      var source = safeLabel(params.get('utm_source'));
      var medium = safeLabel(params.get('utm_medium'));
      var ref = document.referrer ? new URL(document.referrer) : null;
      var external = ref && ref.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '');
      if (source || external) {
        result.traffic_source = source || safeLabel(ref.hostname.replace(/^www\./, '')) || 'unknown';
        result.traffic_medium = medium || (external && /(^|\.)google\.[a-z.]+$/i.test(ref.hostname) ? 'organic_or_referral' : 'referral');
      } else if (stored && typeof stored.landing_page === 'string') {
        result = stored;
      }
      sessionStorage.setItem('uplife_source_v1', JSON.stringify(result));
    } catch (err) { /* Attribution never blocks an estimate or navigation. */ }
    return result;
  }
  var attribution = sessionAttribution();
  // Preserve the service/location page that prompted the estimate request.
  // Session-only; store a public page path, never contact details.
  var intentPage = '';
  try {
    var priorIntent = sessionStorage.getItem('uplife_estimate_intent_v1') || '';
    if (/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*\/?$/i.test(priorIntent) && !priorIntent.startsWith('//')) intentPage = priorIntent;
  } catch (err) {}
  function rememberIntent(page) {
    intentPage = page;
    try { sessionStorage.setItem('uplife_estimate_intent_v1', page); } catch (err) {}
  }
  function leadEvent(name, placement) {
    try {
      var params = { lead_page: publicPath(), cta_placement: placement || 'form' };
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      else {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: name, lead_page: params.lead_page, cta_placement: params.cta_placement });
      }
    } catch (err) { /* Analytics must never interfere with contact actions. */ }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var placement = a.closest('.callbar') ? 'mobile_bar' :
      a.closest('.header') ? 'header' :
      a.closest('.hero__copy, .phead') ? 'hero' :
      a.closest('[data-formwrap]') ? 'estimate_form' :
      a.closest('.home-proof, .service-proof, .project-estimate') ? 'project_proof' :
      a.closest('.home-reviews') ? 'reviews' :
      a.closest('footer') ? 'footer' : 'page_body';
    if (/^tel:/i.test(href)) leadEvent('phone_click', placement);
    else if (/^sms:/i.test(href)) leadEvent('sms_click', placement);
    else {
      try {
        var url = new URL(href, location.href);
        if (url.origin === location.origin && (url.hash === '#free-estimate' || url.pathname === '/contact' || url.pathname === '/contact.html')) {
          // A homepage jump should not overwrite a more specific referring page.
          if (publicPath() !== '/' && publicPath() !== '/contact') rememberIntent(publicPath());
          else if (!intentPage) rememberIntent(publicPath());
          leadEvent('estimate_click', placement);
        }
        if (url.hostname === 'calendar.app.google' || url.hostname === 'calendar.google.com') leadEvent('booking_click', placement);
      } catch (err) {}
    }
  });

  /* ---- quick mobile contact: keep direct call, text and estimate options ---- */
  document.querySelectorAll('.callbar').forEach(function (bar) {
    var call = bar.querySelector('a[href^="tel:"]');
    var estimate = bar.querySelector('a:not([href^="tel:"]):not([href^="sms:"])');
    if (!call || !estimate) return;
    call.textContent = 'Call';
    var text = document.createElement('a');
    text.href = 'sms:+15863563663';
    text.textContent = 'Text';
    bar.insertBefore(text, estimate);
    estimate.href = publicPath() === '/' ? '#free-estimate' : '/#free-estimate';
    estimate.removeAttribute('target');
    estimate.removeAttribute('rel');
    estimate.textContent = 'Free Estimate';
    bar.classList.add('callbar--three');
  });

  /* ---- mobile nav ---- */
  var burger = document.querySelector('.burger');
  var nav = document.querySelector('.nav');
  if (burger && nav) {
    var cta = document.querySelector('.header__cta');

    function setMenuOpen(open) {
      nav.classList.toggle('nav--open', open);
      if (cta) cta.classList.toggle('header__cta--open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    burger.addEventListener('click', function () {
      setMenuOpen(!nav.classList.contains('nav--open'));
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('nav--open')) { setMenuOpen(false); burger.focus(); }
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenuOpen(false);
    });

    document.addEventListener('click', function (event) {
      if (!nav.classList.contains('nav--open')) return;
      if (burger.contains(event.target)) return;
      if (nav.contains(event.target) || (cta && cta.contains(event.target))) return;
      setMenuOpen(false);
    });
  }

  /* ---- reveal on scroll ---- */
  var targets = document.querySelectorAll('.reveal');
  if (targets.length) {
    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px', threshold: 0.01 });
      targets.forEach(function (el) { el.classList.add('is-observed'); io.observe(el); });
    }
  }

  /* ---- lightbox for gallery shots ---- */
  var shots = Array.prototype.slice.call(document.querySelectorAll('[data-lb]'));
  if (shots.length) {
    var box = document.createElement('div');
    box.className = 'lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Project photo');
    box.innerHTML =
      '<button class="lb__close" type="button" aria-label="Close">×</button>' +
      '<button class="lb__nav lb__prev" type="button" aria-label="Previous photo">‹</button>' +
      '<button class="lb__nav lb__next" type="button" aria-label="Next photo">›</button>' +
      '<div><img alt=""><p class="lb__cap"></p></div>';
    document.body.appendChild(box);

    var img = box.querySelector('img');
    var cap = box.querySelector('.lb__cap');
    var idx = 0;
    var opener = null;

    function show(i) {
      idx = (i + shots.length) % shots.length;
      var src = shots[idx];
      var full = src.getAttribute('data-lb') || src.querySelector('img').src;
      img.src = full;
      img.alt = src.querySelector('img').alt || '';
      cap.textContent = src.getAttribute('data-cap') || img.alt;
    }
    function open(i, from) {
      opener = from || null;
      show(i);
      box.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      box.querySelector('.lb__close').focus();
    }
    function close() {
      box.classList.remove('is-open');
      document.body.style.overflow = '';
      img.src = '';
      if (opener) opener.focus();
    }

    shots.forEach(function (s, i) {
      s.addEventListener('click', function () { open(i, s); });
      s.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          open(i, s);
        }
      });
    });
    box.querySelector('.lb__close').addEventListener('click', close);
    box.querySelector('.lb__prev').addEventListener('click', function () { show(idx - 1); });
    box.querySelector('.lb__next').addEventListener('click', function () { show(idx + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (!box.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
    });
  }

  /* ---- estimate form ----
     Posts to /api/estimate. The confirmation panel is only shown when the API
     confirms a lead was actually delivered somewhere — see api/estimate.js. */
  document.querySelectorAll('form[data-estimate]').forEach(function (form) {
    var wrap = form.closest('[data-formwrap]');
    var errBox = wrap.querySelector('[data-error]');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.textContent : '';
    var shown = Date.now();
    var formStarted = false;
    form.addEventListener('input', function () {
      if (!formStarted) { formStarted = true; leadEvent('estimate_form_start', 'estimate_form'); }
    });

    // Preselect a service only when the visitor arrived through an estimate
    // link from a known service page. The customer can always change it.
    var serviceOptions = {
      '/interior-painting': ['Interior painting'],
      '/exterior-painting': ['Exterior painting'],
      '/siding-painting': ['Siding & trim painting'],
      '/exterior-trim': ['Siding & trim painting'],
      '/interior-trim-crown-molding': ['Interior painting'],
      '/drywall-repair': ['Drywall repair'],
      '/drywall-installation-finishing': ['Drywall installation & finishing'],
      '/power-washing': ['Power washing'],
      '/commercial-painting': ['Commercial painting'],
      '/cabinet-painting': ['Cabinet or specialty refinishing', 'Cabinet painting or refinishing'],
      '/specialty-refinishing': ['Cabinet or specialty refinishing', 'Cabinet painting or refinishing']
    };
    var serviceField = form.querySelector('select[name="job"]');
    var sourcePath = (intentPage || '').replace(/\/$/, '');
    var suggested = Object.prototype.hasOwnProperty.call(serviceOptions, sourcePath) ? serviceOptions[sourcePath] : null;
    if (serviceField && !serviceField.value && suggested) {
      var match = Array.prototype.find.call(serviceField.options, function (option) {
        return suggested.indexOf(option.value) !== -1;
      });
      if (match) serviceField.value = match.value;
    }

    function fail(msg) {
      if (!errBox) return;
      errBox.querySelector('[data-error-msg]').textContent = msg;
      errBox.hidden = false;
      errBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (errBox) errBox.hidden = true;

      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      data.elapsed = Date.now() - shown;
      data.lead_page = publicPath();
      data.intent_page = intentPage || attribution.landing_page || publicPath();
      data.landing_page = attribution.landing_page;
      data.traffic_source = attribution.traffic_source;
      data.traffic_medium = attribution.traffic_medium;

      if (btn) { btn.disabled = true; btn.textContent = 'Sending\u2026'; }

      fetch('/api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          return { ok: r.ok, status: r.status, body: j };
        });
      }).then(function (r) {
        if (r.ok && r.body.ok) {
          if (Array.isArray(r.body.delivered) && r.body.delivered.length) leadEvent('generate_lead');
          wrap.classList.add('is-sent');
          var confirmation = wrap.querySelector('.form__ok');
          if (confirmation) { confirmation.setAttribute('tabindex', '-1'); confirmation.focus(); }
          return;
        }
        fail(
          r.body.code === 'too_fast'
            ? 'Please review your project details, then try sending again.'
            : r.body.code === 'not_configured' || r.status === 503
            ? 'This form is not taking messages just yet. Please call or text 586-356-3663 and we will get straight back to you.'
            : r.body.code === 'bad_phone'
              ? 'That phone number does not look right \u2014 please check it and try again.'
              : 'Sorry, that did not go through. Please call or text 586-356-3663 and we will get straight back to you.'
        );
      }).catch(function () {
        fail('Sorry, that did not go through \u2014 you may be offline. Please call or text 586-356-3663.');
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = label; }
      });
    });
  });

  /* ---- mark the current page in the nav ---- */
  var here = location.pathname.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '');
  if (here.length > 1) here = here.replace(/\/$/, '');
  document.querySelectorAll('.nav a').forEach(function (a) {
    var href = a.getAttribute('href').replace(/\.html$/, '').replace(/\/$/, '');
    if (href === here || (here === '' && href === '/')) a.setAttribute('aria-current', 'page');
  });
})();