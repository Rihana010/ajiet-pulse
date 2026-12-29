/* AJIET Pulse - staff panel (attendance, CIE marks, notices, mentor notes) */
(function () {
  const root = document.getElementById('admin-root');
  const A = window.A = {
    me: null, route: 'overview', todayISO: new Date().toISOString().slice(0, 10),
    classes: [], overview: null,
    att: { subjectId: null, date: null, period: 1, statuses: {}, roster: null },
    cie: { subjectId: null, component: 'Test 1', max: 25, roster: null },
    students: { q: '', list: [] },
    studentId: null,
  };
  const esc = UI.esc;

  const NAV = [
    ['overview', 'grid', 'Overview'],
    ['attendance', 'check-circle', 'Attendance'],
    ['cie', 'clipboard', 'CIE marks'],
    ['notices', 'bell', 'Notices'],
    ['feedback', 'edit', 'Mentor notes'],
    ['students', 'users', 'Students'],
    ['leaves', 'calendar', 'Leave requests'],
  ];

  /* -------------------------------------------------------------------- boot */
  async function boot() {
    UI.applyTheme();
    if (!API.token) return renderLogin();
    try {
      const me = (await API.get('/api/me')).data;
      if (me.role !== 'staff') {
        return renderLogin('This panel is for staff accounts. Parent accounts use the main app.');
      }
      A.me = me;
      renderShell();
    } catch (e) {
      renderLogin(e.message);
    }
  }

  function renderLogin(err) {
    root.innerHTML = `<div class="admin-login">
      <form class="admin-login__card" id="staff-login-form">
        <img class="admin-login__logo" src="/assets/ajiet-logo.svg" alt="AJIET">
        <div class="side__tag" style="color:var(--maroon)">AJIET Pulse · staff</div>
        <h1 style="font-size:21px;margin:6px 0 4px">Faculty sign in</h1>
        <p class="small muted" style="margin-bottom:16px">
          Mark attendance, enter CIE marks, publish notices and record mentor notes.</p>
        <label class="field">
          <span class="field__label">Staff ID or email</span>
          <input class="input" name="staff_code" placeholder="AJ-FAC-000" autocomplete="username" required>
        </label>
        <label class="field" style="margin-top:10px">
          <span class="field__label">Password</span>
          <input class="input" type="password" name="password" placeholder="••••••••"
                 autocomplete="current-password" required>
        </label>
        <div class="field__err" ${err ? '' : 'hidden'}>${esc(err || '')}</div>
        <button class="btn" style="margin-top:16px" type="submit">Sign in</button>
        <div class="otp-demo" style="margin-top:12px">${UI.icon('info', 'ic--sm')}
          <span>Demo · <b>AJ-FAC-124</b> (faculty) or <b>AJ-FAC-101</b> (admin) ·
            password <b>ajiet@123</b></span></div>
        <div class="divider"></div>
        <a class="btn btn--ghost" href="/">Open the parent app</a>
      </form></div>`;

    document.getElementById('staff-login-form').onsubmit = async ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const btn = ev.target.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Signing in';
      try {
        const r = (await API.post('/api/staff/login', {
          staff_code: (fd.get('staff_code') || '').toString().trim(),
          password: (fd.get('password') || '').toString(),
        })).data;
        API.setToken(r.token);
        A.me = (await API.get('/api/me')).data;
        renderShell();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Sign in';
        const box = ev.target.querySelector('.field__err');
        box.hidden = false;
        box.textContent = e.message;
      }
    };
  }

  /* ------------------------------------------------------------------- shell */
  function renderShell() {
    root.innerHTML = `<div class="shell">
      <aside class="side">
        <div class="side__brand">
          <img src="/assets/ajiet-logo.svg" alt="AJIET">
        </div>
        <nav class="side__nav">
          ${NAV.map(([k, ic, label]) => `<button class="side__link ${A.route === k ? 'side__link--on' : ''}"
            data-act="nav" data-route="${k}">${UI.icon(ic)}<span>${label}</span></button>`).join('')}
        </nav>
        <div class="side__foot">
          <div class="side__who">${esc(A.me.name)}
            <small>${esc(A.me.designation)} · ${esc(A.me.staff_code)}</small></div>
          <button class="side__out" data-act="logout">${UI.icon('logout', 'ic--sm')} Sign out</button>
        </div>
      </aside>
      <main class="main">
        <div class="main__head">
          <div>
            <div class="main__title" id="main-title">Overview</div>
            <div class="main__sub" id="main-sub">A J Institute of Engineering and Technology</div>
          </div>
          <div class="spacer" style="flex:1"></div>
          <button class="iconbtn" data-act="theme">${UI.icon(UI.theme() === 'dark' ? 'sun' : 'moon')}</button>
          <a class="iconbtn" href="/" title="Parent app">${UI.icon('cap')}</a>
        </div>
        <div class="main__body" id="main-body">${UI.skeletonList(3, 60)}</div>
      </main></div>`;
    go(A.route);
  }

  function setHead(title, sub) {
    const t = document.getElementById('main-title');
    const s = document.getElementById('main-sub');
    if (t) t.textContent = title;
    if (s) s.textContent = sub;
  }

  async function go(route) {
    A.route = route;
    document.querySelectorAll('.side__link').forEach(el =>
      el.classList.toggle('side__link--on', el.dataset.route === route));
    const body = document.getElementById('main-body');
    if (!body) return;
    body.innerHTML = UI.skeletonList(3, 60);
    try {
      if (route === 'overview') await viewOverview();
      else if (route === 'attendance') await viewAttendance();
      else if (route === 'cie') await viewCie();
      else if (route === 'notices') await viewNotices();
      else if (route === 'feedback') await viewFeedback();
      else if (route === 'students') await viewStudents();
      else if (route === 'leaves') await viewLeaves();
    } catch (e) {
      body.innerHTML = `<div class="panel"><div class="panel__body">
        <div class="bold">${esc(e.message)}</div>
        <button class="btn btn--sm" style="margin-top:10px" data-act="reload">Try again</button>
      </div></div>`;
    }
  }

  async function loadClasses() {
    if (A.classes.length) return A.classes;
    const d = (await API.get('/api/staff/overview')).data;
    A.overview = d;
    A.classes = d.classes;
    return A.classes;
  }

  /* ---------------------------------------------------------------- overview */
  async function viewOverview() {
    const d = (await API.get('/api/staff/overview')).data;
    A.overview = d;
    A.classes = d.classes;
    setHead('Overview', `${d.weekday}, ${UI.date(d.today, 'long')}`);
    const body = document.getElementById('main-body');
    body.innerHTML = `
      <div class="cards">
        ${stat('My subjects', d.classes.length, 'assigned this semester', 'chart')}
        ${stat('Subjects marked today', d.marked_subjects_today, 'attendance entries', 'check-circle')}
        ${stat('Leave requests', d.pending_leaves, 'awaiting your action', 'calendar', d.pending_leaves ? 'warn' : '')}
        ${stat('Students below 85%', d.shortage_students.length, 'attendance shortage', 'alert', d.shortage_students.length ? 'danger' : '')}
      </div>

      <div class="split" style="margin-top:16px">
        <div class="panel">
          <div class="panel__head">
            <div class="panel__title">Attendance shortage</div>
            <div class="spacer" style="flex:1"></div>
            <span class="pill pill--danger">below 85%</span>
          </div>
          <div class="panel__body panel__body--flush scrollbox">
            <table class="roster">
              <thead><tr><th>Student</th><th>Subject</th><th class="right">Attended</th><th class="right">%</th></tr></thead>
              <tbody>
                ${d.shortage_students.map(r => `<tr>
                  <td><div class="bold" style="font-size:13px">${esc(r.name)}</div>
                    <div class="roster__usn">${esc(r.usn)}</div></td>
                  <td>${esc(r.short)}</td>
                  <td class="right num">${r.p}/${r.n}</td>
                  <td class="right"><span class="pill pill--danger">${r.percent}%</span></td>
                </tr>`).join('') || `<tr><td colspan="4" class="muted center"
                  style="padding:24px">Every student is above the threshold.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel__head"><div class="panel__title">Latest notices</div></div>
          <div class="panel__body">
            <div class="stack">
              ${d.notices.map(n => `<div class="rowflex" style="gap:10px;align-items:flex-start">
                <div class="row__icon">${UI.icon('bell')}</div>
                <div style="flex:1;min-width:0">
                  <div class="small bold trunc">${esc(n.title)}</div>
                  <div class="tiny muted">${esc(UI.titleCase(n.category))} · ${esc(n.date_label)}</div>
                </div></div>`).join('')}
            </div>
            <button class="btn btn--quiet btn--sm" style="margin-top:14px" data-act="nav"
              data-route="notices">${UI.icon('plus', 'ic--sm')} Publish a notice</button>
          </div>
        </div>
      </div>

      <div class="panel" style="margin-top:16px">
        <div class="panel__head"><div class="panel__title">My classes</div></div>
        <div class="panel__body panel__body--flush">
          <table class="roster">
            <thead><tr><th>Subject</th><th>Code</th><th>Branch</th><th>Sem</th>
              <th class="right">Strength</th><th></th></tr></thead>
            <tbody>${d.classes.map(c => `<tr>
              <td><div class="bold" style="font-size:13px">${esc(c.name)}</div>
                <div class="roster__usn">${esc(c.kind === 'lab' ? 'Laboratory' : 'Theory')}</div></td>
              <td class="roster__usn">${esc(c.code)}</td>
              <td>${esc(c.branch)}</td>
              <td>${c.semester}-${esc(c.section)}</td>
              <td class="right num">${c.strength}</td>
              <td class="right">
                <button class="btn btn--quiet btn--sm" data-act="nav" data-route="attendance"
                  data-subject="${c.subject_id}">Mark</button></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  function stat(label, value, foot, icon, tone) {
    return `<div class="stat">
      <div class="stat__label">${UI.icon(icon, 'ic--sm')} ${esc(label)}</div>
      <div class="stat__value ${tone ? 'stat--' + tone : ''}">${value}</div>
      <div class="stat__foot">${esc(foot)}</div>
    </div>`;
  }

  /* -------------------------------------------------------------- attendance */
  async function viewAttendance(subjectId) {
    const classes = await loadClasses();
    if (subjectId) A.att.subjectId = Number(subjectId);
    if (!A.att.subjectId) A.att.subjectId = classes.length ? classes[0].subject_id : null;
    if (!A.att.date) A.att.date = A.todayISO;
    const subj = classes.find(c => c.subject_id === A.att.subjectId) || classes[0];
    setHead('Mark attendance', subj ? `${subj.code} · ${subj.branch} ${subj.semester}-${subj.section}` : '');

    const body = document.getElementById('main-body');
    body.innerHTML = `<div class="panel">
      <div class="panel__body">
        <div class="toolbar">
          <label class="field field--grow">
            <span class="field__label">Subject</span>
            <select class="select" data-act="att-subject">
              ${classes.map(c => `<option value="${c.subject_id}"
                ${c.subject_id === A.att.subjectId ? 'selected' : ''}>
                ${esc(c.code)} · ${esc(c.short)} (Sem ${c.semester}-${esc(c.section)})</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span class="field__label">Date</span>
            <input class="input" type="date" value="${A.att.date}" data-act="att-date">
          </label>
          <label class="field">
            <span class="field__label">Period</span>
            <select class="select" data-act="att-period">
              ${[1, 2, 3, 4, 5, 6, 7].map(p => `<option value="${p}"
                ${p === A.att.period ? 'selected' : ''}>P${p}</option>`).join('')}
            </select>
          </label>
          <button class="btn btn--quiet btn--sm" data-act="att-load"
            style="height:48px">${UI.icon('refresh', 'ic--sm')} Load</button>
        </div>
      </div>
    </div>
    <div id="roster-slot" style="margin-top:16px">${UI.skeletonList(2, 40)}</div>`;

    await loadRoster();
  }

  async function loadRoster() {
    const slot = document.getElementById('roster-slot');
    if (!slot) return;
    try {
      const d = (await API.get(`/api/staff/roster?subject_id=${A.att.subjectId}` +
        `&date=${A.att.date}&period=${A.att.period}`)).data;
      A.att.roster = d;
      A.att.statuses = {};
      d.students.forEach(s => { A.att.statuses[s.id] = s.status || 'present'; });
      renderRoster(d);
    } catch (e) {
      slot.innerHTML = `<div class="panel"><div class="panel__body">${esc(e.message)}</div></div>`;
    }
  }

  function renderRoster(d) {
    const slot = document.getElementById('roster-slot');
    const counts = () => {
      const v = Object.values(A.att.statuses);
      return { p: v.filter(x => x === 'present').length, a: v.filter(x => x === 'absent').length,
        l: v.filter(x => x === 'late').length, o: v.filter(x => x === 'od').length };
    };
    const c = counts();
    slot.innerHTML = `<div class="panel">
      <div class="panel__head">
        <div class="panel__title">${esc(d.subject.name)}</div>
        <span class="pill">${esc(d.section === 'A' ? 'Section A' : 'Section B')}</span>
        <span class="pill">${esc(UI.date(d.date, 'short'))} · P${d.period}</span>
        ${d.already_marked ? '<span class="pill pill--info">Already marked — editing</span>'
        : d.last_marked_date ? `<span class="pill pill--warn">Last marked ${esc(UI.date(d.last_marked_date, 'short'))}</span>` : ''}
        <div class="spacer" style="flex:1"></div>
        <button class="btn btn--quiet btn--sm" data-act="att-all" data-v="present">All present</button>
        <button class="btn btn--quiet btn--sm" data-act="att-all" data-v="absent">All absent</button>
      </div>
      <div class="panel__body panel__body--flush">
        <div class="scrollbox">
          <table class="roster">
            <thead><tr><th style="width:44px">#</th><th>Student</th><th>USN</th>
              <th style="width:260px">Status</th></tr></thead>
            <tbody>
              ${d.students.map((s, i) => `<tr data-row="${s.id}"
                class="${A.att.statuses[s.id] === 'absent' ? 'is-absent' : ''}">
                <td class="roster__usn">${i + 1}</td>
                <td class="bold" style="font-size:13px">${esc(s.name)}</td>
                <td class="roster__usn">${esc(s.usn)}</td>
                <td>
                  <div class="toggle">
                    ${[['present', 'P'], ['absent', 'A'], ['late', 'L'], ['od', 'OD']].map(([v, l]) =>
          `<button data-act="att-set" data-id="${s.id}" data-v="${v}"
                        class="${A.att.statuses[s.id] === v ? 'on' : ''}">${l}</button>`).join('')}
                  </div>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="sticky-save">
        <span class="chip-count" id="att-counts">
          <b style="color:var(--good)">${c.p}</b> present ·
          <b style="color:var(--danger)">${c.a}</b> absent ·
          <b style="color:var(--warn)">${c.l}</b> late ·
          <b style="color:var(--info)">${c.o}</b> on duty
        </span>
        <div class="spacer" style="flex:1"></div>
        <button class="btn btn--sm" data-act="att-save">Save attendance</button>
      </div>
    </div>`;
  }

  function refreshCounts() {
    const el = document.getElementById('att-counts');
    if (!el) return;
    const v = Object.values(A.att.statuses);
    el.innerHTML = `<b style="color:var(--good)">${v.filter(x => x === 'present').length}</b> present ·
      <b style="color:var(--danger)">${v.filter(x => x === 'absent').length}</b> absent ·
      <b style="color:var(--warn)">${v.filter(x => x === 'late').length}</b> late ·
      <b style="color:var(--info)">${v.filter(x => x === 'od').length}</b> on duty`;
  }

  /* --------------------------------------------------------------- CIE marks */
  async function viewCie(subjectId) {
    const classes = await loadClasses();
    if (subjectId) A.cie.subjectId = Number(subjectId);
    if (!A.cie.subjectId) A.cie.subjectId = classes.length ? classes[0].subject_id : null;
    const subj = classes.find(c => c.subject_id === A.cie.subjectId);
    setHead('CIE marks', subj ? `${subj.code} · ${subj.short} · Sem ${subj.semester}-${subj.section}` : '');
    const components = ['Test 1', 'Test 2', 'Quiz', 'Assignment', 'Lab Test', 'Record & Observation'];
    const maxFor = { 'Test 1': 25, 'Test 2': 25, 'Quiz': 10, 'Assignment': 10, 'Lab Test': 30,
      'Record & Observation': 20 };

    const body = document.getElementById('main-body');
    body.innerHTML = `<div class="panel"><div class="panel__body">
      <div class="toolbar">
        <label class="field field--grow">
          <span class="field__label">Subject</span>
          <select class="select" data-act="cie-subject">
            ${classes.map(c => `<option value="${c.subject_id}"
              ${c.subject_id === A.cie.subjectId ? 'selected' : ''}>
              ${esc(c.code)} · ${esc(c.short)} (Sem ${c.semester}-${esc(c.section)})</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span class="field__label">Assessment</span>
          <select class="select" data-act="cie-component">
            ${components.map(c => `<option ${c === A.cie.component ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span class="field__label">Max marks</span>
          <input class="input" type="number" min="1" max="100" style="width:110px"
            value="${maxFor[A.cie.component] || A.cie.max}" data-act="cie-max">
        </label>
        <button class="btn btn--quiet btn--sm" style="height:48px" data-act="cie-load">
          ${UI.icon('refresh', 'ic--sm')} Load</button>
      </div>
    </div></div>
    <div id="cie-slot" style="margin-top:16px">${UI.skeletonList(2, 40)}</div>`;
    await loadCie();
  }

  async function loadCie() {
    const slot = document.getElementById('cie-slot');
    if (!slot) return;
    try {
      const d = (await API.get(`/api/staff/cie?subject_id=${A.cie.subjectId}`)).data;
      A.cie.roster = d;
      slot.innerHTML = `<div class="panel">
        <div class="panel__head">
          <div class="panel__title">${esc(d.subject.name)}</div>
          <span class="pill">${esc(A.cie.component)}</span>
          <span class="pill">max ${A.cie.max}</span>
          <div class="spacer" style="flex:1"></div>
          <span class="tiny muted">Existing: ${d.components.map(c => esc(c.name)).join(' · ') || 'none'}</span>
        </div>
        <div class="panel__body panel__body--flush">
          <div class="scrollbox">
            <table class="roster">
              <thead><tr><th style="width:44px">#</th><th>Student</th><th>USN</th>
                <th class="right">CIE total</th><th style="width:150px">${esc(A.cie.component)} marks</th></tr></thead>
              <tbody>
                ${d.students.map((s, i) => `<tr>
                  <td class="roster__usn">${i + 1}</td>
                  <td class="bold" style="font-size:13px">${esc(s.name)}</td>
                  <td class="roster__usn">${esc(s.usn)}</td>
                  <td class="right num">${s.cie_total}</td>
                  <td class="right"><input class="mark-input" type="number" step="0.5" min="0"
                    max="${A.cie.max}" data-cie="${s.id}"
                    value="${s.marks[A.cie.component] !== null && s.marks[A.cie.component] !== undefined
          ? s.marks[A.cie.component] : ''}"></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="sticky-save">
          <span class="tiny muted">Blank fields are left unchanged.</span>
          <div class="spacer" style="flex:1"></div>
          <button class="btn btn--sm" data-act="cie-save">Save ${esc(A.cie.component)} marks</button>
        </div>
      </div>`;
    } catch (e) {
      slot.innerHTML = `<div class="panel"><div class="panel__body">${esc(e.message)}</div></div>`;
    }
  }

  /* ----------------------------------------------------------------- notices */
  async function viewNotices() {
    setHead('Notices', 'Published to parent app');
    const d = (await API.get('/api/staff/notices')).data;
    document.getElementById('main-body').innerHTML = `
      <div class="split">
        <div class="panel">
          <div class="panel__head"><div class="panel__title">Published notices</div>
            <div class="spacer" style="flex:1"></div>
            <span class="pill">${d.items.length}</span></div>
          <div class="panel__body panel__body--flush">
            <table class="roster">
              <thead><tr><th>Title</th><th>Category</th><th>Published</th>
                <th class="right">Read by</th><th></th></tr></thead>
              <tbody>${d.items.map(n => `<tr>
                <td><div class="bold" style="font-size:13px">${esc(n.title)}</div>
                  ${n.pinned ? '<span class="pill pill--gold">Pinned</span>' : ''}</td>
                <td>${esc(UI.titleCase(n.category))}</td>
                <td class="roster__usn">${esc(n.date_label)}</td>
                <td class="right num">${n.reads}</td>
                <td class="right"><button class="iconbtn" data-act="notice-del" data-id="${n.id}"
                  style="color:var(--danger)">${UI.icon('trash', 'ic--sm')}</button></td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel__head"><div class="panel__title">New notice</div></div>
          <div class="panel__body">
            <form id="notice-form">
              <label class="field">
                <span class="field__label">Title</span>
                <input class="input" name="title" maxlength="120" required
                  placeholder="e.g. SEE timetable released">
              </label>
              <label class="field" style="margin-top:10px">
                <span class="field__label">Message</span>
                <textarea class="textarea" name="body" maxlength="1200" required
                  placeholder="Details parents should know..."></textarea>
              </label>
              <div class="rowflex" style="gap:10px;margin-top:10px">
                <label class="field" style="flex:1">
                  <span class="field__label">Category</span>
                  <select class="select" name="category">
                    ${['academic', 'exam', 'fee', 'event', 'circular'].map(c =>
        `<option value="${c}">${UI.titleCase(c)}</option>`).join('')}
                  </select>
                </label>
                <label class="field" style="flex:1">
                  <span class="field__label">Semester</span>
                  <select class="select" name="audience_sem">
                    <option value="">All semesters</option>
                    ${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<option value="${s}">Sem ${s}</option>`).join('')}
                  </select>
                </label>
              </div>
              <label class="rowflex" style="gap:8px;margin-top:12px;font-size:13px">
                <input type="checkbox" name="pinned"> Pin to the top
              </label>
              <button class="btn" style="margin-top:14px" type="submit">Publish to parents</button>
            </form>
          </div>
        </div>
      </div>`;

    document.getElementById('notice-form').onsubmit = async ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const btn = ev.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        const r = (await API.post('/api/staff/notices', {
          title: fd.get('title'), body: fd.get('body'), category: fd.get('category'),
          audience_sem: fd.get('audience_sem') ? Number(fd.get('audience_sem')) : null,
          pinned: fd.get('pinned') === 'on',
        })).data;
        UI.toast(r.message, 'good');
        go('notices');
      } catch (e) {
        UI.toast(e.message, 'danger');
        btn.disabled = false;
      }
    };
  }

  /* ------------------------------------------------------------ mentor notes */
  async function viewFeedback() {
    setHead('Mentor notes', 'Shared with parents instantly');
    const [mine, students] = await Promise.all([
      API.get('/api/staff/feedback'),
      API.get('/api/staff/students?q='),
    ]);
    document.getElementById('main-body').innerHTML = `
      <div class="split">
        <div class="panel">
          <div class="panel__head"><div class="panel__title">My recent notes</div>
            <div class="spacer" style="flex:1"></div>
            <span class="pill">${mine.data.items.length}</span></div>
          <div class="panel__body">
            <div class="stack">
              ${mine.data.items.map(f => `<div class="card"><div class="card__body">
                <div class="rowflex" style="gap:8px">
                  <span class="pill ${f.tone === 'positive' ? 'pill--good'
        : f.tone === 'concern' ? 'pill--danger' : 'pill--info'}">${esc(UI.titleCase(f.tone))}</span>
                  <span class="spacer" style="flex:1"></span>
                  <span class="tiny muted">${esc(f.date_label)}</span>
                </div>
                <div class="bold small" style="margin-top:8px">${esc(f.student)}
                  <span class="tiny muted">${esc(f.usn)}</span></div>
                <p class="small muted" style="margin-top:4px">${esc(f.message)}</p>
              </div></div>`).join('') || UI.empty('No notes yet', 'Remarks you write appear here.', 'edit')}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel__head"><div class="panel__title">Write a note</div></div>
          <div class="panel__body">
            <form id="fb-form">
              <label class="field">
                <span class="field__label">Student</span>
                <select class="select" name="student_id" required>
                  <option value="">Select a student</option>
                  ${students.data.items.map(s => `<option value="${s.id}">
                    ${esc(s.usn)} · ${esc(s.name)} (Sem ${s.semester}-${esc(s.section)})</option>`).join('')}
                </select>
              </label>
              <div class="rowflex" style="gap:10px;margin-top:10px">
                <label class="field" style="flex:1">
                  <span class="field__label">Tone</span>
                  <select class="select" name="tone">
                    <option value="positive">Appreciation</option>
                    <option value="concern">Needs attention</option>
                    <option value="info" selected>Update</option>
                  </select>
                </label>
                <label class="field" style="flex:1">
                  <span class="field__label">About</span>
                  <select class="select" name="category">
                    <option value="academic">Academics</option>
                    <option value="attendance">Attendance</option>
                    <option value="behaviour">Behaviour</option>
                    <option value="placement">Placement</option>
                  </select>
                </label>
              </div>
              <label class="field" style="margin-top:10px">
                <span class="field__label">Remark</span>
                <textarea class="textarea" name="message" maxlength="600" required
                  placeholder="Specific, factual and actionable works best for parents."></textarea>
              </label>
              <button class="btn" style="margin-top:14px" type="submit">Share with parent</button>
            </form>
          </div>
        </div>
      </div>`;

    document.getElementById('fb-form').onsubmit = async ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const btn = ev.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        const r = (await API.post('/api/staff/feedback', {
          student_id: Number(fd.get('student_id')), tone: fd.get('tone'),
          category: fd.get('category'), message: fd.get('message'),
        })).data;
        UI.toast(r.message, 'good');
        go('feedback');
      } catch (e) {
        UI.toast(e.message, 'danger');
        btn.disabled = false;
      }
    };
  }

  /* ---------------------------------------------------------------- students */
  async function viewStudents() {
    setHead('Students', 'Search by name or USN');
    const d = (await API.get('/api/staff/students?q=' + encodeURIComponent(A.students.q))).data;
    A.students.list = d.items;
    document.getElementById('main-body').innerHTML = `
      <div class="panel"><div class="panel__body">
        <label class="field">
          <span class="field__label">Search</span>
          <input class="input" id="stu-q" placeholder="Name or USN" value="${esc(A.students.q)}">
        </label>
      </div></div>
      <div class="panel" style="margin-top:16px">
        <div class="panel__body panel__body--flush">
          <table class="roster">
            <thead><tr><th>Student</th><th>USN</th><th>Class</th>
              <th class="right">Attendance</th><th></th></tr></thead>
            <tbody id="stu-rows">${d.items.map(s => `<tr>
              <td class="bold" style="font-size:13px">${esc(s.name)}</td>
              <td class="roster__usn">${esc(s.usn)}</td>
              <td>${esc(s.branch)} ${s.semester}-${esc(s.section)}</td>
              <td class="right">${s.attendance === null ? '—'
        : `<span class="pill ${s.attendance >= 85 ? 'pill--good'
          : s.attendance >= 75 ? 'pill--warn' : 'pill--danger'}">${s.attendance}%</span>`}</td>
              <td class="right"><button class="btn btn--quiet btn--sm" data-act="stu-open"
                data-id="${s.id}">Open</button></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>
      <div id="stu-detail"></div>`;

    const input = document.getElementById('stu-q');
    let timer;
    input.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        A.students.q = input.value.trim();
        viewStudents();
        const el = document.getElementById('stu-q');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      }, 320);
    };
  }

  async function openStudent(id) {
    const slot = document.getElementById('stu-detail');
    if (!slot) return;
    slot.innerHTML = '<div style="margin-top:16px">' + UI.skeletonList(1, 60) + '</div>';
    const d = (await API.get('/api/staff/student/' + id)).data;
    slot.innerHTML = `<div class="panel" style="margin-top:16px">
      <div class="panel__head">
        <div class="panel__title">${esc(d.student.name)}</div>
        <span class="pill">${esc(d.student.usn)}</span>
        <span class="pill">${esc(d.student.branch)} ${d.student.semester}-${esc(d.student.section)}</span>
        <div class="spacer" style="flex:1"></div>
        <span class="pill ${d.attendance.percent >= 85 ? 'pill--good'
      : d.attendance.percent >= 75 ? 'pill--warn' : 'pill--danger'}">
          ${d.attendance.percent}% overall</span>
        <button class="iconbtn" data-act="stu-close">${UI.icon('x')}</button>
      </div>
      <div class="panel__body">
        <div class="split">
          <table class="roster">
            <thead><tr><th>Subject</th><th class="right">Attended</th><th class="right">%</th></tr></thead>
            <tbody>${d.subjects.map(s => `<tr>
              <td>${esc(s.short)} <span class="roster__usn">${esc(s.code)}</span></td>
              <td class="right num">${s.attended}/${s.sessions}</td>
              <td class="right"><span class="pill ${s.percent >= 85 ? 'pill--good'
        : s.percent >= 75 ? 'pill--warn' : 'pill--danger'}">${s.percent}%</span></td>
            </tr>`).join('')}</tbody>
          </table>
          <div>
            <div class="panel__title" style="margin-bottom:8px">Mentor notes</div>
            ${d.feedback.map(f => `<div style="border-left:2px solid var(--line);
              padding-left:10px;margin-bottom:10px">
              <div class="tiny muted">${esc(UI.date(f.on_date, 'short'))} · ${esc(f.staff_name)}</div>
              <div class="small">${esc(f.message)}</div></div>`).join('')
      || '<div class="tiny muted">No notes yet.</div>'}
          </div>
        </div>
      </div>
    </div>`;
    slot.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ------------------------------------------------------------------ leaves */
  async function viewLeaves() {
    setHead('Leave requests', 'Approve or reject parent requests');
    const d = (await API.get('/api/staff/leaves')).data;
    document.getElementById('main-body').innerHTML = `
      <div class="panel"><div class="panel__body panel__body--flush">
        <table class="roster">
          <thead><tr><th>Student</th><th>Dates</th><th>Reason</th><th>Applied</th>
            <th>Status</th><th></th></tr></thead>
          <tbody>${d.items.map(l => `<tr>
            <td><div class="bold" style="font-size:13px">${esc(l.student)}</div>
              <div class="roster__usn">${esc(l.usn)}</div></td>
            <td>${esc(l.from_label)}${l.from_date !== l.to_date ? ' → ' + esc(l.to_label) : ''}</td>
            <td style="max-width:320px">${esc(l.reason)}</td>
            <td class="roster__usn">${esc(l.applied_label)}</td>
            <td>${UI.statusPill(l.status)}</td>
            <td class="right">${l.status === 'pending' ? `
              <div class="rowflex" style="gap:6px;justify-content:flex-end">
                <button class="btn btn--sm" data-act="leave-decide" data-id="${l.id}"
                  data-status="approved">Approve</button>
                <button class="btn btn--quiet btn--sm" data-act="leave-decide" data-id="${l.id}"
                  data-status="rejected">Reject</button></div>` : ''}</td>
          </tr>`).join('') || `<tr><td colspan="6" class="center muted"
            style="padding:30px">No leave requests.</td></tr>`}</tbody>
        </table>
      </div></div>`;
  }

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;

    if (act === 'nav') {
      if (el.dataset.subject) {
        const id = Number(el.dataset.subject);
        if (el.dataset.route === 'attendance') A.att.subjectId = id;
        if (el.dataset.route === 'cie') A.cie.subjectId = id;
      }
      go(el.dataset.route);
      return;
    }
    if (act === 'theme') {
      UI.setTheme(UI.theme() === 'dark' ? 'light' : 'dark');
      el.innerHTML = UI.icon(UI.theme() === 'dark' ? 'sun' : 'moon');
      return;
    }
    if (act === 'logout') {
      const ok = await UI.confirm({ title: 'Sign out of the staff panel?', confirm: 'Sign out' });
      if (!ok) return;
      API.setToken(null);
      API.clearCache();
      A.me = null;
      renderLogin();
      return;
    }
    if (act === 'reload') { go(A.route); return; }

    /* attendance */
    if (act === 'att-set') {
      const id = Number(el.dataset.id);
      A.att.statuses[id] = el.dataset.v;
      const row = el.closest('tr');
      row.classList.toggle('is-absent', el.dataset.v === 'absent');
      row.querySelectorAll('.toggle button').forEach(b =>
        b.classList.toggle('on', b.dataset.v === el.dataset.v));
      refreshCounts();
      return;
    }
    if (act === 'att-all') {
      Object.keys(A.att.statuses).forEach(id => { A.att.statuses[id] = el.dataset.v; });
      document.querySelectorAll('.roster tbody tr[data-row]').forEach(row => {
        row.classList.toggle('is-absent', el.dataset.v === 'absent');
        row.querySelectorAll('.toggle button').forEach(b =>
          b.classList.toggle('on', b.dataset.v === el.dataset.v));
      });
      refreshCounts();
      return;
    }
    if (act === 'att-load') {
      const d = document.querySelector('[data-act="att-date"]');
      if (d) A.att.date = d.value;
      await loadRoster();
      return;
    }
    if (act === 'att-save') {
      const records = Object.entries(A.att.statuses)
        .map(([id, status]) => ({ student_id: Number(id), status }));
      if (!records.length) return UI.toast('Nothing to save', 'danger');
      el.disabled = true;
      try {
        const r = (await API.post('/api/staff/attendance', {
          subject_id: A.att.subjectId, date: A.att.date, period: A.att.period, records,
        })).data;
        UI.toast(r.message, 'good');
        await loadRoster();
      } catch (e) {
        UI.toast(e.message, 'danger');
      } finally { el.disabled = false; }
      return;
    }

    /* cie */
    if (act === 'cie-load') {
      await loadCie();
      return;
    }
    if (act === 'cie-save') {
      const entries = [];
      document.querySelectorAll('[data-cie]').forEach(inp => {
        if (inp.value !== '') {
          entries.push({ student_id: Number(inp.dataset.cie), marks: Number(inp.value) });
        }
      });
      if (!entries.length) return UI.toast('No marks entered', 'danger');
      el.disabled = true;
      try {
        const r = (await API.post('/api/staff/cie', {
          subject_id: A.cie.subjectId, component: A.cie.component,
          max_marks: A.cie.max, entries,
        })).data;
        UI.toast(r.message, 'good');
        await loadCie();
      } catch (e) {
        UI.toast(e.message, 'danger');
      } finally { el.disabled = false; }
      return;
    }

    /* notices / feedback / students / leaves */
    if (act === 'notice-del') {
      const ok = await UI.confirm({ title: 'Delete this notice?',
        text: 'Parents will no longer see it.', confirm: 'Delete' });
      if (!ok) return;
      await API.del('/api/staff/notices/' + el.dataset.id);
      UI.toast('Notice deleted', 'good');
      go('notices');
      return;
    }
    if (act === 'stu-open') { openStudent(Number(el.dataset.id)); return; }
    if (act === 'stu-close') {
      const s = document.getElementById('stu-detail');
      if (s) s.innerHTML = '';
      return;
    }
    if (act === 'leave-decide') {
      el.disabled = true;
      try {
        await API.patch('/api/staff/leaves/' + el.dataset.id, { status: el.dataset.status });
        UI.toast('Leave ' + el.dataset.status, 'good');
        go('leaves');
      } catch (e) { UI.toast(e.message, 'danger'); el.disabled = false; }
      return;
    }
  });

  document.addEventListener('change', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'att-subject') {
      A.att.subjectId = Number(el.value);
      viewAttendance(A.att.subjectId);
    }
    if (el.dataset.act === 'att-period') {
      A.att.period = Number(el.value);
      loadRoster();
    }
    if (el.dataset.act === 'att-date') {
      A.att.date = el.value;
      loadRoster();
    }
    if (el.dataset.act === 'cie-subject') {
      A.cie.subjectId = Number(el.value);
      viewCie(A.cie.subjectId);
    }
    if (el.dataset.act === 'cie-component') {
      A.cie.component = el.value;
      const maxFor = { 'Test 1': 25, 'Test 2': 25, 'Quiz': 10, 'Assignment': 10,
        'Lab Test': 30, 'Record & Observation': 20 };
      A.cie.max = maxFor[el.value] || 25;
      viewCie();
    }
    if (el.dataset.act === 'cie-max') {
      A.cie.max = Number(el.value) || 25;
    }
  });

  boot();
})();
