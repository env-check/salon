(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  document.documentElement.classList.add('js');
  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  /* Masthead and mobile menu */
  const head = $('[data-masthead]');
  if (head) {
    const onScroll = () => head.classList.toggle('is-scrolled', scrollY > 24);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const toggle = $('[data-menu-toggle]');
    const label = $('[data-menu-label]');
    const outside = $$('body > main, body > footer, body > .skip');
    const setMenu = (open) => {
      head.classList.toggle('is-open', open);
      document.body.classList.toggle('is-locked', open);
      toggle.setAttribute('aria-expanded', String(open));
      label.textContent = open ? 'Close' : 'Menu';
      outside.forEach((el) => { el.inert = open; });
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('.nav a, .wordmark', head).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && head.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
    });
    matchMedia('(min-width: 1001px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* Current section in the nav */
  if (hasIO) {
    const links = new Map($$('.nav a').map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = links.get(entry.target.id);
        if (!link) return;
        if (entry.isIntersecting) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* Reveals: only hide what is still below the fold */
  if (hasIO && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        entry.target.classList.remove('pre');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('[data-reveal]').forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('pre');
      io.observe(el);
    });
  }

  /* "Book ..." links preselect the service */
  $$('[data-book]').forEach((a) => a.addEventListener('click', () => {
    const select = $('#f-service');
    if (select) select.value = a.dataset.book;
  }));

  /* Lightbox (without <dialog> support the links open the image directly) */
  const dialog = $('[data-dialog]');
  if (dialog && typeof dialog.showModal === 'function') {
    const items = $$('[data-lightbox]');
    const img = $('[data-dialog-img]', dialog);
    const caption = $('[data-dialog-caption]', dialog);
    let index = 0;
    let opener = null;
    const show = (n) => {
      index = (n + items.length) % items.length;
      img.src = items[index].getAttribute('href');
      img.alt = $('img', items[index]).alt;
      caption.textContent = `${items[index].dataset.caption} · ${index + 1} of ${items.length}`;
    };
    items.forEach((a, i) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      opener = a;
      show(i);
      dialog.showModal();
      document.body.classList.add('is-locked');
    }));
    $('[data-close]', dialog).addEventListener('click', () => dialog.close());
    $('[data-lb-prev]', dialog).addEventListener('click', () => show(index - 1));
    $('[data-lb-next]', dialog).addEventListener('click', () => show(index + 1));
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('is-locked');
      if (opener) opener.focus();
    });
  }

  /* Reservation request: validates, then hands over to the visitor's email app */
  const form = $('[data-form]');
  if (form) {
    form.noValidate = true;
    const required = $$('[required]', form);
    const status = $('[data-status]', form);
    const dateField = form.elements.date;
    const now = new Date();
    dateField.min = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

    const check = (field) => {
      let message = '';
      if (!field.value.trim()) message = field.type === 'email' ? 'Please enter your email address.' : 'Please enter your name.';
      else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())) message = 'That address looks incomplete, e.g. name@example.com.';
      field.setAttribute('aria-invalid', String(Boolean(message)));
      document.getElementById(field.getAttribute('aria-describedby')).textContent = message;
      return !message;
    };
    required.forEach((f) => {
      f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const invalid = required.filter((f) => !check(f));
      if (invalid.length) { status.textContent = ''; invalid[0].focus(); return; }
      const data = new FormData(form);
      const body = [
        `Name: ${data.get('name')}`,
        `Email: ${data.get('email')}`,
        `Service: ${data.get('service')}`,
        `Preferred date: ${data.get('date') || 'flexible'}`,
        '',
        data.get('message') || ''
      ].join('\r\n');
      const to = form.getAttribute('action').replace('mailto:', '');
      location.href = `mailto:${to}?subject=${encodeURIComponent('Reservation request — ' + data.get('service'))}&body=${encodeURIComponent(body)}`;
      status.textContent = `Your email app should now open. If it does not, write to ${to}.`;
    });
  }
})();
