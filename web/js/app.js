/* AJIET Pulse - app shell, router and event wiring */
(function () {
  const app = document.getElementById('app');

  const S = window.S = {
    me: null,
    meta: null,
    children: [],
    childId: Number(localStorage.getItem('ajiet.childId')) || null,
    childName: '',
    childSem: '',
    cache: {},
    route: 'login',
    acadTab: null,
    attTab: 'subjects',
    ttDay: null,
    noticeFilter: 'all',
    openNotices: {},
    pendingInstall: null,
    lastOtp: null,
  };

  /* ------------------------------------------------------------- route table */
  const child = () => S.childId;
  const ROUTES = {
    login: { auth: true, load: async () => ({ meta: S.meta || (await API.get('/api/meta')).data }) },
    otp: { auth: true, load: async () => ({ info: S.lastOtp }) },
    staff: { auth: true, load: async () => ({ meta: S.meta || (await API.get('/api/meta')).data }) },
    home: {
      tab: 'home',
      load: async () => {
        const pt = `/api/child/${child()}/dashboard`;
        S.cache['dashboard'] = (await API.get(pt)).data;
        return S.cache['dashboard'];
      },
    },
    attendance: {
      tab: 'attendance',
      load: async () => (await API.get(`/api/child/${child()}/attendance?days=60`)).data,
    },
    academics: {
      tab: 'academics',
      load: async () => {
        const [a, t] = await Promise.all([
          API.get(`/api/child/${child()}/academics`),
          API.get(`/api/child/${child()}/timetable`),
        ]);
        S.cache['timetable'] = t.data;
        return a.data;
      },
    },
    timetable: {
      tab: 'academics',
      load: async () => {
        const t = await API.get(`/api/child/${child()}/timetable`);
        S.cache['timetable'] = t.data;
        return (await API.get(`/api/child/${child()}/academics`)).data;
      },
    },
    notices: {
      tab: 'notices',
      load: async () => (await API.get(`/api/child/${child()}/notices`)).data,
    },
    more: { tab: 'more', load: async () => ({}) },
    profile: { load: async () => (await API.get(`/api/child/${child()}/profile`)).data },
    feedback: { load: async () => (await API.get(`/api/child/${child()}/feedback`)).data },
    fees: { load: async () => (await API.get(`/api/child/${child()}/fees`)).data },
    leaves: { load: async () => (await API.get(`/api/child/${child()}/leaves`)).data },
    settings: { load: async () => ({}) },
    about: { load: async () => ({ meta: S.meta || (await API.get('/api/meta')).data }) },
  };

  const TABS = [
    ['home', 'home', 'Home'],
    ['attendance', 'check-circle', 'Attendance'],
    ['academics', 'chart', 'Academics'],
    ['notices', 'bell', 'Notices'],
    ['more', 'grid', 'More'],
  ];

  function tabbar(active) {
    return `<nav class="tabbar">${TABS.map(([key, ic, label]) => `
      <button class="tab ${active === key ? 'tab--on' : ''}" data-action="nav" data-to="${key}">
        ${UI.icon(ic)}<span>${label}</span>
      </button>`).join('')}</nav>`;
  }

  /* ---------------------------------------------------------------- rendering */
  let reqId = 0;

  async function show(route, opts) {
    opts = opts || {};
    if (!ROUTES[route]) route = S.me ? 'home' : 'login';
    S.route = route;
    const def = ROUTES[route];
    const my = ++reqId;
    if (!opts.keepScroll) window.scrollTo(0, 0);

    // auth screens take over the whole viewport
    if (def.auth) {
      try {
        const data = await def.load();
        if (my !== reqId) return;
        if (route === 'login') app.innerHTML = Views.login(data.meta, opts.error);
        else if (route === 'otp') app.innerHTML = Views.otp(data.info, opts.error);
        else app.innerHTML = Views.staffLogin(data.meta, opts.error);
        if (route === 'otp') startResendTimer();
      } catch (err) {
        app.innerHTML = Views.login(S.meta, err.message);
      }
      return;
    }

    // skeleton first
    const paint = (html, active) => {
      app.innerHTML = `<div class="view" id="view">${html}</div>` + tabbar(active);
      const view = document.getElementById('view');
      if (view && !opts.keepScroll) view.scrollTop = 0;
      attachScrollShadow();
    };
    paint(UI.skeletonScreen(), def.tab);

    try {
      const data = await def.load();
      if (my !== reqId) return;
      const html = renderRoute(route, data);
      paint(html, def.tab);
      if (API.offline) UI.toast('Showing saved data — you are offline', 'danger');
      if (S.pendingInstall) renderInstallSlot();
    } catch (err) {
      if (my !== reqId) return;
      if (err.status === 401) { hardSignOut(); return; }
      paint(`<header class="topbar" id="topbar">
          <div class="topbar__title">Something went wrong</div></header>
        <div class="pad" style="padding-top:16px">
          <div class="card"><div class="card__body">
            <div class="bold small">${UI.esc(err.message)}</div>
            <p class="tiny muted" style="margin-top:6px">Check your connection and try again.</p>
            <button class="btn btn--sm" style="margin-top:12px" data-action="refresh">
              Try again</button>
          </div></div>
        </div>`, def.tab);
    }
  }

  function renderRoute(route, data) {
    switch (route) {
      case 'home': return Views.home(data);
      case 'attendance': return Views.attendance(data);
      case 'academics': return Views.academics(data);
      case 'timetable': S.acadTab = 'timetable'; return Views.academics(data);
      case 'notices': return Views.notices(data);
      case 'more': return Views.more();
      case 'profile': return Views.profile(data);
      case 'feedback': return Views.feedback(data);
      case 'fees': return Views.fees(data);
      case 'leaves': return Views.leaves(data);
      case 'settings': return Views.settings();
      case 'about': return Views.about(data.meta);
      default: return '';
    }
  }

  function attachScrollShadow() {
    const view = document.getElementById('view');
    const bar = document.getElementById('topbar');
    if (!view || !bar) return;
    const onScroll = () => bar.classList.toggle('scrolled', view.scrollTop > 4);
    view.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* -------------------------------------------------------------- navigation */
  const BACK = { attendance: 'home', academics: 'home', notices: 'home', more: 'home',
    profile: 'more', feedback: 'more', fees: 'more', leaves: 'more', settings: 'more',
    about: 'more', timetable: 'more' };

  function go(route, opts) {
    if (location.hash !== '#/' + route) {
      history.pushState({ route }, '', '#/' + route);
    }
    show(route, opts);
  }

  window.addEventListener('popstate', ev => {
    const r = (ev.state && ev.state.route) || hashRoute();
    show(r);
  });

  function hashRoute() {
    const h = (location.hash || '').replace(/^#\/?/, '');
    return h && ROUTES[h] ? h : null;
  }

  /* ------------------------------------------------------------------- auth */
  async function boot() {
    UI.applyTheme();
    try {
      S.meta = (await API.get('/api/meta')).data;
    } catch (e) { S.meta = null; }

    if (API.token) {
      try {
        const me = (await API.get('/api/me')).data;
        await afterSignIn(me);
        const want = hashRoute();
        go(want || 'home', { keepScroll: true });
        return;
      } catch (err) {
        API.setToken(null);
      }
    }
    const want = hashRoute();
    show(want === 'staff' ? 'staff' : 'login');
  }

  async function afterSignIn(me) {
    S.me = me;
    if (me.role === 'parent') {
      S.children = me.children || [];
      const stored = Number(localStorage.getItem('ajiet.childId'));
      const valid = S.children.some(c => c.id === stored);
      S.childId = valid ? stored : (S.children[0] && S.children[0].id) || null;
      if (!S.childId) throw new Error('No student is linked to this number.');
      localStorage.setItem('ajiet.childId', S.childId);
      syncChildLabels();
    }
  }

  function syncChildLabels() {
    const c = S.children.find(x => x.id === S.childId);
    S.childName = c ? c.name : '';
    S.childSem = c ? c.semester : '';
  }

  function hardSignOut() {
    API.setToken(null);
    API.clearCache();
    S.me = null; S.children = []; S.childId = null;
    S.route = 'login';
    history.replaceState({ route: 'login' }, '', '#/login');
    show('login');
  }

  let resendTimer = null;
  function startResendTimer() {
    clearInterval(resendTimer);
    if (!Views._otpDeadline) Views._otpDeadline = Date.now() + 30000;
    const tick = () => {
      const btn = document.getElementById('resend');
      if (!btn) { clearInterval(resendTimer); return; }
      const left = Math.max(0, Math.round((Views._otpDeadline - Date.now()) / 1000));
      if (left > 0) {
        btn.disabled = true;
        btn.style.opacity = '.5';
        btn.textContent = `Resend OTP in ${left}s`;
      } else {
        btn.disabled = false;
        btn.style.opacity = '';
        btn.textContent = 'Resend OTP';
      }
    };
    tick();
    resendTimer = setInterval(tick, 1000);
  }

  /* ----------------------------------------------------------------- events */
  document.addEventListener('submit', async ev => {
    const action = ev.target.dataset.action;
    if (!action) return;
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const btn = ev.target.querySelector('button[type="submit"]');

    if (action === 'login') {
      const phone = (fd.get('phone') || '').toString().replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(phone)) {
        return showInlineError('login-err', 'Enter a valid 10-digit mobile number.');
      }
      setBusy(btn, true);
      try {
        const r = (await API.post('/api/auth/otp', { phone })).data;
        S.lastOtp = { phone, demo_otp: r.demo_otp };
        Views._otpDeadline = Date.now() + 30000;
        go('otp');
      } catch (err) {
        showInlineError('login-err', err.message);
      } finally { setBusy(btn, false); }
      return;
    }

    if (action === 'verify') {
      const code = (fd.get('code') || '').toString().replace(/\D/g, '');
      if (code.length !== 6) return showInlineError('otp-err', 'Enter the 6-digit OTP.');
      setBusy(btn, true);
      try {
        const r = (await API.post('/api/auth/verify', { phone: S.lastOtp.phone, code })).data;
        API.setToken(r.token);
        const me = (await API.get('/api/me')).data;
        await afterSignIn(me);
        UI.haptic(12);
        history.replaceState({ route: 'home' }, '', '#/home');
        show('home');
      } catch (err) {
        showInlineError('otp-err', err.message);
      } finally { setBusy(btn, false); }
      return;
    }

    if (action === 'staff-submit') {
      const staff_code = (fd.get('staff_code') || '').toString().trim();
      const password = (fd.get('password') || '').toString();
      setBusy(btn, true);
      try {
        const r = (await API.post('/api/staff/login', { staff_code, password })).data;
        API.setToken(r.token);
        location.href = '/admin';
      } catch (err) {
        showInlineError('field-err', err.message);
        UI.toast(err.message, 'danger');
      } finally { setBusy(btn, false); }
      return;
    }

    if (action === 'leave-submit') {
      const body = {
        from_date: fd.get('from_date'), to_date: fd.get('to_date'), reason: fd.get('reason'),
      };
      setBusy(btn, true);
      try {
        const r = (await API.post(`/api/child/${child()}/leaves`, body)).data;
        UI.closeSheet();
        UI.toast(r.message || 'Leave request sent', 'good');
        show('leaves');
      } catch (err) {
        UI.toast(err.message, 'danger');
      } finally { setBusy(btn, false); }
    }
  });

  function showInlineError(id, msg) {
    const el = document.getElementById(id);
    if (!el) { UI.toast(msg, 'danger'); return; }
    el.hidden = false;
    el.textContent = msg;
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    if (busy) {
      btn.dataset.label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Please wait';
    } else {
      btn.disabled = false;
      if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
    }
  }

  document.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    if (el.tagName === 'FORM') return;    // handled by submit
    UI.haptic(6);

    switch (a) {
      case 'nav':
        if (el.dataset.tab) S.acadTab = el.dataset.tab;
        go(el.dataset.to);
        break;
      case 'back':
        if (history.length > 1 && document.referrer !== '') history.back();
        else go(BACK[S.route] || 'home');
        break;
      case 'refresh': {
        el.style.transform = 'rotate(180deg)';
        el.style.transition = 'transform .4s';
        await show(S.route, { keepScroll: true });
        UI.toast('Updated', 'good');
        break;
      }
      case 'autofill-otp': {
        const input = document.querySelector('input[name="code"]');
        if (input) { input.value = el.dataset.code; input.focus(); }
        break;
      }
      case 'resend-otp': {
        if (!S.lastOtp) break;
        try {
          const r = (await API.post('/api/auth/otp', { phone: S.lastOtp.phone })).data;
          S.lastOtp.demo_otp = r.demo_otp;
          Views._otpDeadline = Date.now() + 30000;
          startResendTimer();
          UI.toast('A new OTP has been sent', 'good');
          show('otp');
        } catch (err) { UI.toast(err.message, 'danger'); }
        break;
      }
      case 'staff-login':
        location.href = '/admin';
        break;
      case 'switch-child': {
        if (S.children.length < 2) {
          go('profile');
          break;
        }
        UI.sheet({
          title: 'Switch student',
          sub: 'Both children are linked to this number.',
          html: `<div class="rows">${S.children.map(c => `<button class="row" data-action="set-child" data-id="${c.id}">
            <div class="row__icon">${UI.icon('cap')}</div>
            <div class="row__main"><div class="row__title">${UI.esc(c.name)}</div>
              <div class="row__sub">${UI.esc(c.usn)} · ${UI.esc(c.branch)} · Sem ${c.semester}-${UI.esc(c.section)}</div></div>
            ${c.id === S.childId ? '<span class="pill pill--good">Viewing</span>' : UI.icon('chev-right', 'row__chev')}
          </button>`).join('')}</div>`,
        });
        break;
      }
      case 'set-child': {
        const id = Number(el.dataset.id);
        S.childId = id;
        localStorage.setItem('ajiet.childId', id);
        syncChildLabels();
        API.clearCache();
        UI.closeSheet();
        S.acadTab = null; S.attTab = 'subjects'; S.ttDay = null;
        show(['home', 'attendance', 'academics', 'notices', 'more', 'profile', 'fees',
          'feedback', 'leaves', 'timetable'].includes(S.route) ? S.route : 'home');
        UI.toast('Showing ' + S.childName, 'good');
        break;
      }
      case 'att-tab':
        S.attTab = el.dataset.tab;
        show('attendance', { keepScroll: true });
        break;
      case 'acad-tab':
        S.acadTab = el.dataset.tab;
        show(S.route === 'timetable' ? 'academics' : S.route, { keepScroll: true });
        break;
      case 'tt-day':
        S.ttDay = Number(el.dataset.day);
        show(S.route, { keepScroll: true });
        break;
      case 'notice-filter':
        S.noticeFilter = el.dataset.cat;
        show('notices', { keepScroll: true });
        break;
      case 'cal-month': {
        const dir = Number(el.dataset.dir);
        const c = Views._cal || {};
        const now = new Date();
        let m = (c.month === undefined ? now.getMonth() : c.month) + dir;
        let y = c.year === undefined ? now.getFullYear() : c.year;
        if (m > 11) { m = 0; y++; }
        if (m < 0) { m = 11; y--; }
        Views._cal = { month: m, year: y };
        show('attendance', { keepScroll: true });
        break;
      }
      case 'notice': {
        const id = el.dataset.id;
        const open = !S.openNotices[id];
        S.openNotices[id] = open;
        if (open) {
          try { await API.post(`/api/notices/${id}/read`); } catch (e) { /* offline */ }
        }
        show(S.route, { keepScroll: true });
        break;
      }
      case 'alert':
        go(el.dataset.target || 'home');
        break;
      case 'leave-new':
        UI.sheet({ title: 'Apply for leave', sub: S.childName, html: Views.leaveForm() });
        break;
      case 'set-theme':
        UI.setTheme(el.dataset.theme);
        show(S.route, { keepScroll: true });
        break;
      case 'toggle-theme':
        UI.setTheme(UI.theme() === 'dark' ? 'light' : 'dark');
        show(S.route, { keepScroll: true });
        break;
      case 'install':
        promptInstall();
        break;
      case 'clear-cache':
        API.clearCache();
        UI.toast('Offline data cleared', 'good');
        break;
      case 'logout': {
        const ok = await UI.confirm({
          title: 'Sign out?', text: 'You will need the OTP again to sign back in.',
          confirm: 'Sign out',
        });
        if (!ok) break;
        try { await API.post('/api/auth/logout'); } catch (e) { /* ignore */ }
        hardSignOut();
        break;
      }
    }
  });

  /* ------------------------------------------------------- install / offline */
  function promptInstall() {
    if (S.pendingInstall) {
      S.pendingInstall.prompt();
      S.pendingInstall = null;
      return;
    }
    UI.sheet({
      title: 'Install AJIET Pulse',
      sub: 'Works offline once installed.',
      html: `<div class="stack small">
        <div class="card"><div class="card__body">
          <div class="bold">Android · Chrome</div>
          <p class="tiny muted" style="margin-top:4px">Tap the ⋮ menu → <b>Add to Home screen</b>
            → Install.</p></div></div>
        <div class="card"><div class="card__body">
          <div class="bold">iPhone · Safari</div>
          <p class="tiny muted" style="margin-top:4px">Tap the Share icon → <b>Add to Home Screen</b>.</p>
          </div></div>
        <div class="card"><div class="card__body">
          <div class="bold">Desktop</div>
          <p class="tiny muted" style="margin-top:4px">Click the install icon in the address bar.</p>
          </div></div>
      </div>`,
    });
  }

  function renderInstallSlot() {
    const slot = document.getElementById('install-slot');
    if (!slot) return;
    slot.innerHTML = `<div class="install-card">
      <div class="row__icon" style="background:var(--gold-soft);color:var(--gold)">${UI.icon('download')}</div>
      <div style="flex:1">
        <div class="bold small">Install AJIET Pulse</div>
        <div class="tiny muted">Faster, full-screen and works offline.</div>
      </div>
      <button class="btn btn--sm" data-action="install">Install</button>
    </div>`;
  }

  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    S.pendingInstall = ev;
    if (S.route === 'home') renderInstallSlot();
  });

  window.addEventListener('online', () => {
    UI.toast('Back online', 'good');
    if (S.me) show(S.route, { keepScroll: true });
  });
  window.addEventListener('offline', () => UI.toast('You are offline — showing saved data', 'danger'));

  window.addEventListener('ajiet:signedout', () => hardSignOut());

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') UI.closeSheet();
  });

  /* ------------------------------------------------------------------ startup */
  if (history.state === null) history.replaceState({ route: hashRoute() || 'home' }, '', location.hash || '#/home');
  boot();
})();
