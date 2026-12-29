/* AJIET Pulse - parent app screens.
   Every view is a pure function of (data, S) that returns HTML; app.js handles
   routing, data loading and all click events through data-action attributes. */
(function () {
  const V = {};
  const e = (...a) => UI.esc(...a);

  /* --------------------------------------------------------------- shared bits */
  function brandRow(title, sub, right) {
    return `<header class="topbar" id="topbar">
      <div>
        <div class="topbar__title">${e(title)}</div>
        ${sub ? `<div class="topbar__sub">${e(sub)}</div>` : ''}
      </div>
      <div class="topbar__spacer"></div>
      ${right || ''}
    </header>`;
  }

  function backRow(title, sub, right) {
    return `<header class="topbar" id="topbar">
      <button class="iconbtn" data-action="back" aria-label="Go back">${UI.icon('arrow-left')}</button>
      <div style="min-width:0">
        <div class="topbar__title trunc">${e(title)}</div>
        ${sub ? `<div class="topbar__sub trunc">${e(sub)}</div>` : ''}
      </div>
      <div class="topbar__spacer"></div>
      ${right || ''}
    </header>`;
  }

  function sectionHead(title, action) {
    return `<div class="section__head">
      <div class="section__title">${e(title)}</div>
      ${action ? `<button class="section__action" data-action="nav" data-to="${action.to}">
        ${e(action.label)} ${UI.icon('chev-right', 'ic--sm')}</button>` : ''}
    </div>`;
  }

  function alertBlock(a) {
    return `<button class="alert alert--${a.tone}" data-action="alert" data-target="${a.target}">
      <div class="alert__icon">${UI.icon(a.icon)}</div>
      <div style="flex:1">
        <div class="alert__title">${e(a.title)}</div>
        <div class="alert__text">${e(a.detail)}</div>
      </div>
      ${UI.icon('chev-right', 'ic--sm')}
    </button>`;
  }

  function classRow(c) {
    const free = !c.subject_id;
    const statusPill = c.my_status ? UI.statusPill(c.my_status) : '';
    const cls = `tl__item tl__item--${c.state}${free ? ' tl__item--free' : ''}`;
    return `<div class="${cls}">
      <div class="tl__time">
        <div class="tl__start">${e(c.start)}</div>
        <div class="tl__end">${e(c.end)}</div>
      </div>
      <div class="tl__rail"><div class="tl__dot"></div></div>
      <div class="tl__body">
        <div class="tl__subject">
          <span class="trunc">${e(free ? (c.label || 'Free hour') : c.short)}</span>
          ${c.is_next ? '<span class="pill pill--gold">Next</span>' : ''}
          ${c.state === 'ongoing' ? '<span class="pill pill--danger">Now</span>' : ''}
          ${statusPill}
        </div>
        ${free ? '' : `<div class="tl__meta">
          <span>${e(c.name)}</span>
          <span>${e(c.room || '')}</span>
          <span>${e(c.faculty || '')}</span>
        </div>`}
      </div>
    </div>`;
  }

  function weekStrip(week) {
    return `<div class="card" style="padding:12px 10px">
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px">
        ${week.map(d => {
      const cls = d.sessions === 0 ? 'none' : d.present === d.sessions ? 'good' : d.present === 0 ? 'bad' : 'part';
      const bg = cls === 'good' ? 'var(--good-bg)' : cls === 'bad' ? 'var(--danger-bg)'
        : cls === 'part' ? 'var(--warn-bg)' : 'var(--card-2)';
      const fg = cls === 'good' ? 'var(--good)' : cls === 'bad' ? 'var(--danger)'
        : cls === 'part' ? 'var(--warn)' : 'var(--muted)';
      return `<div style="text-align:center;background:${bg};border-radius:10px;padding:7px 0;
            ${d.is_today ? 'box-shadow:inset 0 0 0 1.5px var(--maroon)' : ''}">
          <div style="font-size:9.5px;font-weight:650;letter-spacing:.04em;color:var(--muted)">${e(d.weekday.toUpperCase())}</div>
          <div class="num" style="font-size:12px;font-weight:680;color:${d.is_future ? 'var(--line-strong)' : fg};margin-top:2px">
            ${d.is_future ? '·' : d.sessions ? d.present + '/' + d.sessions : '—'}</div>
        </div>`;
    }).join('')}
      </div>
      <div class="tiny muted center" style="margin-top:8px">This week · classes attended</div>
    </div>`;
  }

  /* ---------------------------------------------------------------------- LOGIN */
  V.login = function (meta, err) {
    const demo = meta && meta.demo_logins;
    return `<div class="auth">
      <div class="auth__inner">
        <div class="auth__top">
          <img class="auth__logo" src="/assets/ajiet-logo.svg" alt="A J Institute of Engineering and Technology">
          <span class="auth__badge">${UI.icon('shield', 'ic--sm')} Parent app</span>
          <h1 class="auth__title">Stay with your child's<br>college journey</h1>
          <p class="auth__tag">Attendance, CIE marks, timetable and mentor updates — from AJIET, for parents.</p>
        </div>
        <form class="auth__card" data-action="login">
          <h2>Sign in</h2>
          <p class="small muted" style="margin-bottom:14px">Use the mobile number registered with the college.</p>
          <label class="field">
            <span class="field__label">Registered mobile number</span>
            <div class="rowflex" style="gap:8px">
              <span style="padding:0 12px;height:48px;display:flex;align-items:center;
                    border:1px solid var(--line-strong);border-radius:13px;font-weight:600;
                    font-size:15px;background:var(--card-2)">+91</span>
              <input class="input" name="phone" inputmode="numeric" autocomplete="tel-national"
                     maxlength="10" placeholder="10-digit number" value="${e(V._lastPhone || '')}">
            </div>
          </label>
          <div class="field__err" id="login-err" ${err ? '' : 'hidden'}>${e(err || '')}</div>
          <button class="btn" style="margin-top:14px" type="submit">
            Send OTP ${UI.icon('chev-right', 'ic--sm')}
          </button>
          ${demo ? `<div class="tiny muted center" style="margin-top:12px">
            Demo build — try <b>${e(demo.parent)}</b>
          </div>` : ''}
          <div class="divider"></div>
          <button class="btn btn--ghost btn--sm" type="button" style="width:100%"
                  data-action="staff-login">Faculty / staff sign in</button>
        </form>
        <p class="auth__legal">A J Institute of Engineering and Technology, Mangaluru<br>
          Affiliated to VTU Belagavi · Approved by AICTE</p>
      </div>
    </div>`;
  };

  /* ------------------------------------------------------------------------ OTP */
  V.otp = function (info, err) {
    V._lastPhone = info.phone;
    const seconds = Math.max(0, Math.round((V._otpDeadline - Date.now()) / 1000));
    return `<div class="auth">
      <div class="auth__inner">
        <div class="auth__top">
          <img class="auth__logo" src="/assets/ajiet-logo.svg" alt="AJIET">
          <span class="auth__badge">Verify</span>
          <h1 class="auth__title">Enter the OTP</h1>
          <p class="auth__tag">Sent to +91 ${e(info.phone.slice(0, 2))}•••••${e(info.phone.slice(-3))}.</p>
        </div>
        <form class="auth__card" data-action="verify">
          <h2>Verification code</h2>
          <p class="small muted" style="margin-bottom:14px">6 digits, valid for 5 minutes.</p>
          <input class="input input--otp" name="code" inputmode="numeric" maxlength="6"
                 autocomplete="one-time-code" autofocus>
          <div class="field__err" id="otp-err" ${err ? '' : 'hidden'}>${e(err || '')}</div>
          ${info.demo_otp ? `<div class="otp-demo">${UI.icon('info', 'ic--sm')}
            <span>Demo build · your OTP is <b>${e(info.demo_otp)}</b></span>
            <button type="button" class="linkbtn" data-action="autofill-otp"
              data-code="${e(info.demo_otp)}">Use it</button></div>` : ''}
          <button class="btn" style="margin-top:14px" type="submit">Verify &amp; continue</button>
          <div class="center" style="margin-top:12px">
            <button type="button" class="linkbtn" data-action="resend-otp" id="resend"
              ${seconds > 0 ? 'disabled style="opacity:.5"' : ''}>
              ${seconds > 0 ? `Resend OTP in ${seconds}s` : 'Resend OTP'}</button>
          </div>
          <div class="divider"></div>
          <button class="btn btn--ghost" type="button" data-action="nav" data-to="login">Change number</button>
        </form>
        <p class="auth__legal">By continuing you agree to receive academic updates from AJIET.</p>
      </div>
    </div>`;
  };

  /* ----------------------------------------------------------------------- HOME */
  V.home = function (d) {
    const a = d.attendance, st = d.student;
    const tone = a.percent >= 85 ? 'good' : a.percent >= 75 ? 'warn' : 'danger';
    const trendChip = (a.trend !== null && Math.abs(a.trend) >= 0.5)
      ? `<span class="pill ${a.trend > 0 ? 'pill--good' : 'pill--danger'}">
           ${a.trend > 0 ? '▲' : '▼'} ${Math.abs(a.trend).toFixed(1)} pp</span>` : '';
    return `${brandRow('AJIET Pulse', d.today.weekday + ', ' + UI.date(d.today.date, 'short'), `
        <button class="iconbtn" data-action="refresh" aria-label="Refresh">${UI.icon('refresh')}</button>
        <button class="iconbtn" data-action="nav" data-to="notices" aria-label="Notices">
          ${UI.icon('bell')}${d.unread_notices ? '<span class="dot"></span>' : ''}</button>`)}

      <div class="hero">
        <div class="hero__row">
          <div style="flex:1;min-width:0">
            <div class="hero__greet">Namaskara,</div>
            <div class="hero__name">${e(d.parent.name)}</div>
          </div>
          <span class="brandmark">${e(d.student.branch)} · ${e('SEM ' + st.semester)}</span>
        </div>
        <button class="stu" data-action="switch-child">
          <div class="stu__avatar">${e(st.initials)}</div>
          <div style="min-width:0">
            <div class="stu__name">${e(st.name)}</div>
            <div class="stu__meta">${e(st.usn)} · ${e(st.branch)} · Sem ${st.semester}</div>
          </div>
          <span class="stu__switch">${S.children.length > 1 ? 'Switch' : ''} ${UI.icon('chev-down', 'ic--sm')}</span>
        </button>
      </div>

      <div class="pad" style="margin-top:-28px;position:relative;z-index:2">
        <div class="card" style="padding:14px">
          <div class="rowflex" style="gap:14px">
            ${UI.ring(a.percent, { caption: 'attendance', size: 88 })}
            <div style="flex:1;min-width:0">
              <div class="rowflex" style="gap:6px">
                <span class="bold" style="font-size:13.5px">Overall attendance</span>
                ${UI.statusPill(a.status)}
              </div>
              <div class="small muted" style="margin-top:3px">
                <span class="num">${a.attended}</span> of <span class="num">${a.sessions}</span> classes attended
              </div>
              <div class="rowflex" style="gap:6px;margin-top:8px">
                ${trendChip}
                ${a.shortage_count ? `<span class="pill pill--warn">${a.shortage_count} subject${a.shortage_count > 1 ? 's' : ''} to watch</span>`
        : '<span class="pill pill--good">All subjects on track</span>'}
              </div>
            </div>
          </div>
        </div>

        <div class="grid2" style="margin-top:10px">
          <button class="stat" data-action="nav" data-to="academics">
            <div class="stat__label">${UI.icon('chart', 'ic--sm')} CIE average</div>
            <div class="stat__value ${d.cie.average_percent >= 70 ? 'stat--good' : d.cie.average_percent >= 50 ? '' : 'stat--danger'}">
              ${d.cie.average_percent === null ? '—' : d.cie.average_percent.toFixed(1)}<small>%</small></div>
            <div class="stat__foot">across ${d.cie.subjects.length} subjects</div>
          </button>
          <button class="stat" data-action="nav" data-to="academics" data-tab="assignments">
            <div class="stat__label">${UI.icon('clipboard', 'ic--sm')} Assignments</div>
            <div class="stat__value ${d.assignments.pending ? 'stat--warn' : 'stat--good'}">
              ${d.assignments.pending}</div>
            <div class="stat__foot">${d.assignments.pending ? 'pending submission' : 'all submitted'}</div>
          </button>
        </div>

        ${d.alerts.length ? `<div class="section" style="margin-top:18px">
          ${d.alerts.map(alertBlock).join('')}
        </div>` : ''}

        <div class="section">
          ${sectionHead("Today's classes", { to: 'academics', label: 'Timetable' })}
          <div class="card" style="padding:14px 12px">
            ${d.today.classes.length ? `<div class="tl">${d.today.classes.map(classRow).join('')}</div>`
        : UI.empty('No classes today', 'Enjoy the break.', 'calendar')}
          </div>
        </div>

        <div class="section">
          ${sectionHead('This week')}
          ${weekStrip(d.week)}
        </div>

        ${d.assignments.items.length ? `<div class="section">
          ${sectionHead('Assignment tracker', { to: 'academics', label: 'All work' })}
          <div class="rows">
            ${d.assignments.items.slice(0, 3).map(x => `<div class="row">
              <div class="row__icon">${UI.icon(x.status === 'pending' ? 'clipboard' : 'check-circle')}</div>
              <div class="row__main">
                <div class="row__title row__title--wrap">${e(x.title)}</div>
                <div class="row__sub">${e(x.short)} · ${e(UI.dueLabel(x.days_left))}</div>
              </div>
              ${UI.statusPill(x.status)}
            </div>`).join('')}
          </div>
        </div>` : ''}

        <div class="section">
          ${sectionHead('Latest notices', { to: 'notices', label: 'All' })}
          <div class="stack">
            ${d.notices.slice(0, 2).map(n => `<button class="notice ${n.read ? '' : 'notice--unread'}"
              data-action="notice" data-id="${n.id}">
              <div class="notice__cat" style="color:var(--maroon)">${e(n.category)}</div>
              <div class="notice__title">${e(n.title)}</div>
              <div class="notice__body">${e(n.body)}</div>
              <div class="notice__foot">${UI.icon('calendar', 'ic--sm')} ${e(n.date_label)}
                ${n.read ? '' : '<span class="pill pill--danger" style="margin-left:auto">New</span>'}</div>
            </button>`).join('')}
          </div>
        </div>

        <div class="section">
          ${sectionHead('Mentor')}
          <div class="card"><div class="card__body">
            <div class="rowflex" style="gap:12px">
              <div class="avatar">${e(UI.initials(d.mentor.name))}</div>
              <div style="flex:1;min-width:0">
                <div class="bold" style="font-size:14px">${e(d.mentor.name)}</div>
                <div class="small muted trunc">${e(d.mentor.designation)} · ${e(d.mentor.dept)}</div>
              </div>
              <a class="iconbtn" href="tel:${e(d.mentor.phone)}" style="background:var(--good-bg);color:var(--good)">
                ${UI.icon('phone')}</a>
            </div>
            <div class="rowflex" style="gap:8px;margin-top:12px">
              <button class="btn btn--quiet btn--sm" style="flex:1" data-action="nav" data-to="feedback">
                ${UI.icon('edit', 'ic--sm')} Mentor notes</button>
              <button class="btn btn--quiet btn--sm" style="flex:1" data-action="nav" data-to="leaves">
                ${UI.icon('calendar', 'ic--sm')} Leave</button>
            </div>
          </div></div>
        </div>

        <div id="install-slot" style="margin-top:20px"></div>

        <p class="tiny muted center" style="margin:22px 0 6px">
          AJIET Pulse · demo build · data shown is sample data<br>for demonstration only
        </p>
      </div>`;
  };

  /* ----------------------------------------------------------------- ATTENDANCE */
  V.attendance = function (d) {
    if (!d) return '';
    const tab = S.attTab || 'subjects';
    const o = d.overall;
    const cal = V._cal || {};
    return `${backRow('Attendance', `${e(S.childName)} · Sem ${S.childSem}`, `
        <button class="iconbtn" data-action="refresh" aria-label="Refresh">${UI.icon('refresh')}</button>`)}
      <div class="pad" style="padding-top:14px">
        <div class="card"><div class="card__body">
          <div class="rowflex" style="gap:16px">
            ${UI.ring(o.percent, { size: 104, caption: 'attendance' })}
            <div style="flex:1">
              <div class="kv" style="padding:0 0 6px"><span class="kv__k">Attended</span>
                <span class="kv__v num">${o.attended}</span></div>
              <div class="kv" style="padding:6px 0"><span class="kv__k">Absent</span>
                <span class="kv__v num">${o.absent}</span></div>
              <div class="kv" style="padding:6px 0 0"><span class="kv__k">Total classes</span>
                <span class="kv__v num">${o.sessions}</span></div>
            </div>
          </div>
          <div class="rowflex" style="gap:6px;margin-top:12px">
            ${UI.statusPill(o.status)}
            <span class="pill">VTU requires ${d.threshold.required}%</span>
            <span class="pill">Condonation ≥ ${d.threshold.condonation_floor}%</span>
          </div>
        </div></div>
      </div>

      <div class="seg" style="margin-top:16px">
        ${[['subjects', 'Subjects'], ['calendar', 'Calendar'], ['trend', 'Trend']]
        .map(([k, l]) => `<button class="seg__btn ${tab === k ? 'seg__btn--on' : ''}"
            data-action="att-tab" data-tab="${k}">${l}</button>`).join('')}
      </div>

      <div class="pad" style="margin-top:12px">
        ${tab === 'subjects' ? V._attSubjects(d) : tab === 'calendar' ? V._attCalendar(d, cal) : V._attTrend(d)}
      </div>

      <div class="section">
        ${sectionHead('Recent days')}
        <div class="pad stack">
          ${d.recent.map(day => `<div class="card"><div class="card__body" style="padding:12px 14px">
            <div class="rowflex">
              <div style="flex:1">
                <div class="bold" style="font-size:13.5px">${e(day.weekday)}, ${e(UI.date(day.date, 'short'))}</div>
                <div class="tiny muted">${day.present}/${day.sessions} classes attended</div>
              </div>
              ${day.present === day.sessions ? UI.statusPill('present')
          : day.present === 0 ? UI.statusPill('absent') : `<span class="pill pill--warn">Part day</span>`}
            </div>
            <div class="rowflex wrap" style="gap:5px;margin-top:9px">
              ${day.items.map(i => `<span class="pill ${i.status === 'absent' ? 'pill--danger'
            : i.status === 'late' ? 'pill--warn' : 'pill--good'}">${e(i.short)}</span>`).join('')}
            </div>
          </div></div>`).join('') || UI.empty('No attendance yet', 'Records will appear here.', 'inbox')}
        </div>
      </div>`;
  };

  V._attSubjects = function (d) {
    return `<div class="rows">
      ${d.subjects.map(s => {
      const tone = s.status === 'good' ? 'good' : s.status === 'condonation' ? 'warn' : 'danger';
      const note = s.status === 'good'
        ? (s.can_miss > 0
          ? `Can miss ${s.can_miss} more class${s.can_miss === 1 ? '' : 'es'}`
          : 'No buffer left — attend every class')
        : s.need_to_recover
          ? (s.need_to_recover <= 20 ? `Attend ${s.need_to_recover} classes to reach ${d.threshold.required}%`
            : `Below ${d.threshold.condonation_floor}% condonation floor — meet the mentor`)
          : '';
      return `<div class="subj">
        <div class="subj__top">
          <span class="subj__name">${e(s.short)} <span class="tiny muted">· ${e(s.code)}</span></span>
          <span class="subj__pct" style="color:var(--${tone})">${UI.pct(s.percent)}</span>
        </div>
        <div class="subj__foot">
          ${UI.bar(s.percent, tone)}
          <span class="num nowrap">${s.attended}/${s.sessions}</span>
        </div>
        <div class="rowflex wrap" style="gap:6px;margin-top:8px">
          ${UI.statusPill(s.status)}
          <span class="pill">${e(UI.titleCase(s.kind))} · ${s.credits} cr</span>
          ${note ? `<span class="tiny muted" style="margin-left:auto">${e(note)}</span>` : ''}
        </div>
      </div>`;
    }).join('')}
    </div>`;
  };

  V._attCalendar = function (d, cal) {
    const today = new Date();
    const month = cal.month !== undefined ? cal.month : today.getMonth();
    const year = cal.year !== undefined ? cal.year : today.getFullYear();
    const byDate = {};
    d.calendar.forEach(r => { byDate[r.date] = r; });
    const first = new Date(year, month, 1);
    const days = new Date(year, month + 1, 0).getDate();
    const lead = first.getDay() === 0 ? 6 : first.getDay() - 1;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="cal__day cal__day--empty"></div>';
    for (let day = 1; day <= days; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const rec = byDate[iso];
      let cls = '';
      if (rec) {
        cls = rec.present === rec.sessions ? 'cal__day--present'
          : rec.present === 0 ? 'cal__day--absent' : 'cal__day--partial';
      }
      const isToday = iso === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const future = new Date(iso) > today;
      cells += `<div class="cal__day ${cls} ${isToday ? 'cal__day--today' : ''} ${future ? 'cal__day--future' : ''}">${day}</div>`;
    }
    return `<div class="card"><div class="card__body">
      <div class="rowflex" style="margin-bottom:10px">
        <button class="iconbtn" data-action="cal-month" data-dir="-1">${UI.icon('chev-left')}</button>
        <div style="flex:1;text-align:center" class="bold">
          ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month]} ${year}</div>
        <button class="iconbtn" data-action="cal-month" data-dir="1">${UI.icon('chev-right')}</button>
      </div>
      <div class="cal">
        ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="cal__dow">${x}</div>`).join('')}
        ${cells}
      </div>
      <div class="rowflex wrap" style="gap:10px;margin-top:14px">
        <span class="rowflex" style="gap:5px"><i style="width:10px;height:10px;border-radius:3px;background:var(--good-bg);display:block"></i><span class="tiny muted">Full day</span></span>
        <span class="rowflex" style="gap:5px"><i style="width:10px;height:10px;border-radius:3px;background:var(--warn-bg);display:block"></i><span class="tiny muted">Partial</span></span>
        <span class="rowflex" style="gap:5px"><i style="width:10px;height:10px;border-radius:3px;background:var(--danger-bg);display:block"></i><span class="tiny muted">Absent</span></span>
      </div>
    </div></div>`;
  };

  V._attTrend = function (d) {
    const max = 100;
    return `<div class="card"><div class="card__body">
      <div class="bold small" style="margin-bottom:12px">Week-on-week attendance</div>
      <div class="trend">
        ${d.trend.map(w => `<div class="trend__col">
          <div class="tiny num" style="color:var(--muted)">${w.percent === null ? '—' : Math.round(w.percent)}</div>
          <div class="trend__bar" style="height:${Math.max(4, (w.percent || 0) / max * 100)}%">
            <i style="background:${w.percent === null ? 'var(--line)' : w.percent >= 85 ? 'var(--good)' : w.percent >= 75 ? 'var(--warn)' : 'var(--danger)'}"></i></div>
          <div class="trend__lab">${e(w.label)}</div>
        </div>`).join('')}
      </div>
      <p class="tiny muted" style="margin-top:14px">Each column is a Mon–Sat window ending in the week shown.
        The dashed ${d.threshold.required}% mark is the VTU eligibility requirement.</p>
    </div></div>`;
  };

  /* ----------------------------------------------------------------- ACADEMICS */
  V.academics = function (d) {
    const tab = S.acadTab || 'cie';
    const tabs = [['cie', 'CIE marks'], ['assignments', 'Assignments'], ['timetable', 'Timetable'],
    ['exams', 'SEE'], ['results', 'Results']];
    return `${brandRow('Academics', `${e(S.childName)} · Sem ${S.childSem}`, `
        <button class="iconbtn" data-action="refresh" aria-label="Refresh">${UI.icon('refresh')}</button>`)}
      <div class="seg" style="margin-top:6px">
        ${tabs.map(([k, l]) => `<button class="seg__btn ${tab === k ? 'seg__btn--on' : ''}"
          data-action="acad-tab" data-tab="${k}">${l}</button>`).join('')}
      </div>
      <div class="pad" style="margin-top:14px">
        ${tab === 'cie' ? V._cie(d) : tab === 'assignments' ? V._assignments(d)
        : tab === 'timetable' ? V._timetable() : tab === 'exams' ? V._exams(d)
          : V._results(d)}
      </div>`;
  };

  V._cie = function (d) {
    const avg = d.cie.length ? d.cie_total / d.cie.length : 0;
    return `<div class="card"><div class="card__body">
        <div class="rowflex">
          <div style="flex:1">
            <div class="stat__label">Average CIE per subject</div>
            <div style="font-size:26px;font-weight:700;letter-spacing:-.03em;margin-top:2px">
              ${UI.num(avg, 1)} <small style="font-size:14px;color:var(--muted);font-weight:600">/ 50</small></div>
            <div class="tiny muted" style="margin-top:2px">${d.cie.length} subjects · CIE is 50% of the final grade</div>
          </div>
          ${UI.ring(d.cie_percent, { size: 72, caption: '' })}
        </div>
        <div class="divider"></div>
        <div class="tiny muted">CIE = (Test 1 + Test 2) ÷ 2 ÷ 25 × 30 + Quiz 10 + Assignment 10</div>
      </div></div>

      <div class="rows" style="margin-top:12px">
        ${d.cie.map(c => `<div class="subj">
          <div class="subj__top">
            <span class="subj__name">${e(c.short)} <span class="tiny muted">· ${e(c.code)}</span></span>
            <span class="subj__pct">${UI.num(c.total, 1)}<span class="tiny muted">/${c.max}</span></span>
          </div>
          <div class="subj__foot">${UI.bar(c.percent, c.percent >= 70 ? 'good' : c.percent >= 50 ? 'warn' : 'danger')}
            <span class="nowrap">${UI.pct(c.percent, 0)}</span></div>
          <div class="rowflex wrap" style="gap:5px;margin-top:9px">
            ${c.components.map(x => `<span class="pill">${e(x.name)}: <b>${UI.num(x.marks, 0)}</b>/${UI.num(x.max_marks, 0)}</span>`).join('')}
          </div>
        </div>`).join('')}
      </div>
      <p class="tiny muted" style="margin-top:12px">
        CIA marks are entered by faculty. Report discrepancies to the class teacher before the last working day.</p>`;
  };

  V._assignments = function (d) {
    if (!d.assignments.length) return UI.empty('No assignments', 'Nothing assigned yet.', 'clipboard');
    const rank = { pending: 0, submitted: 1, late: 1, graded: 2 };
    const items = d.assignments.slice().sort((a, b) =>
      (rank[a.status] - rank[b.status]) || (a.days_left - b.days_left));
    const pendingCount = items.filter(a => a.status === 'pending').length;
    return `<div class="rowflex" style="margin-bottom:10px;padding:0 2px">
        <span class="tiny muted">${pendingCount
        ? pendingCount + ' awaiting submission' : 'Everything submitted'}</span>
        <span class="spacer"></span>
        <span class="tiny muted">${items.length} total</span>
      </div>
      <div class="stack">
      ${items.map(a => {
      const late = a.status === 'pending' && a.days_left < 0;
      return `<div class="card" style="border-color:${late ? 'var(--danger)' : 'var(--line)'}">
        <div class="card__body">
          <div class="rowflex" style="gap:8px">
            <span class="pill pill--gold">${e(a.short)}</span>
            ${UI.statusPill(a.status)}
            <span class="spacer"></span>
            <span class="tiny muted nowrap">${UI.num(a.max_marks, 0)} marks</span>
          </div>
          <div class="bold" style="font-size:14px;margin-top:9px">${e(a.title)}</div>
          <div class="small muted" style="margin-top:3px">${e(a.detail || '')}</div>
          <div class="rowflex" style="margin-top:11px;gap:10px">
            <span class="tiny ${late ? 'bold' : 'muted'}" style="${late ? 'color:var(--danger)' : ''}">
              ${UI.icon('calendar', 'ic--sm')} ${e(UI.dueLabel(a.days_left))} · ${e(a.due_label)}</span>
            <span class="spacer"></span>
            ${a.marks !== null ? `<span class="bold small">${UI.num(a.marks, 0)} / ${UI.num(a.max_marks, 0)}</span>` : ''}
          </div>
        </div></div>`;
    }).join('')}
    </div>`;
  };

  V._timetable = function () {
    const data = S.cache['timetable'];
    if (!data) return UI.skeletonList(3, 40);
    const day = S.ttDay || data.today || 1;
    return `<div class="seg" style="padding:0;margin-bottom:12px">
        ${[1, 2, 3, 4, 5, 6].map(n => `<button class="seg__btn ${day === n ? 'seg__btn--on' : ''}"
          data-action="tt-day" data-day="${n}">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][n - 1]}</button>`).join('')}
      </div>
      <div class="card" style="padding:14px 12px">
        <div class="tl">${data.days[day].map(classRow).join('')}</div>
      </div>
      <p class="tiny muted" style="margin-top:10px">${e(data.sat_note)}</p>`;
  };

  V._exams = function (d) {
    if (!d.exams.length) return UI.empty('No exam schedule', 'The SEE timetable is not published yet.', 'calendar');
    return `<div class="card"><div class="card__body" style="padding-bottom:6px">
        <div class="bold small">Semester End Examination (SEE)</div>
        <div class="tiny muted">Visvesvaraya Technological University · Dec 2026 / Jan 2027</div>
      </div>
      <div class="rows" style="border:0;border-radius:0;box-shadow:none">
        ${d.exams.map(x => `<div class="row" style="align-items:flex-start">
          <div style="width:44px;flex:none;text-align:center">
            <div class="tiny muted" style="letter-spacing:.05em">${e(UI.date(x.exam_date, 'short').split(' ')[1].toUpperCase())}</div>
            <div class="bold num" style="font-size:19px;line-height:1.1">${new Date(x.exam_date + 'T00:00:00').getDate()}</div>
          </div>
          <div class="row__main">
            <div class="row__title">${e(x.short)} <span class="tiny muted">· ${e(x.code)}</span></div>
            <div class="row__sub">${e(x.name)}</div>
            <div class="row__sub">${e(x.session)} · ${e(x.room || '')} · ${e(x.weekday)}</div>
          </div>
          ${x.days_left >= 0 ? `<span class="pill ${x.days_left <= 7 ? 'pill--warn' : 'pill--info'}">${x.days_left}d</span>`
        : '<span class="pill">Done</span>'}
        </div>`).join('')}
      </div></div>
      <div class="card" style="margin-top:12px"><div class="card__body">
        <div class="rowflex" style="gap:9px">
          ${UI.icon('info')}
          <div class="small muted">Hall tickets are issued only if attendance is at least 75%.
            Carry the college ID card to every examination.</div>
        </div>
      </div></div>`;
  };

  V._results = function (d) {
    const rs = d.results;
    if (!rs.length) return UI.empty('No results published', 'Results appear after each semester.', 'award');
    const latest = d.latest_result;
    const maxSgpa = 10;
    return `<div class="card"><div class="card__body">
        <div class="rowflex">
          <div style="flex:1">
            <div class="stat__label">CGPA</div>
            <div style="font-size:30px;font-weight:700;letter-spacing:-.03em">${latest.cgpa.toFixed(2)}</div>
            <div class="tiny muted">after ${rs.length} semesters · ${e(d.scheme)}</div>
          </div>
          <div class="right">
            <div class="stat__label">Latest SGPA</div>
            <div style="font-size:20px;font-weight:680">${latest.sgpa.toFixed(2)}</div>
            <div class="tiny muted">Sem ${latest.semester}</div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="trend" style="height:54px">
          ${rs.map(r => `<div class="trend__col">
            <div class="tiny num">${r.sgpa.toFixed(1)}</div>
            <div class="trend__bar" style="height:${r.sgpa / maxSgpa * 100}%"><i></i></div>
            <div class="trend__lab">S${r.semester}</div></div>`).join('')}
        </div>
      </div></div>
      <div class="rows" style="margin-top:12px">
        ${rs.slice().reverse().map(r => `<div class="row">
          <div class="row__icon">${UI.icon('award')}</div>
          <div class="row__main">
            <div class="row__title">Semester ${r.semester}</div>
            <div class="row__sub">${r.credits} credits · ${r.backlogs ? r.backlogs + ' backlog' : 'no backlogs'}</div>
          </div>
          <div class="right">
            <div class="row__value">${r.sgpa.toFixed(2)} <span class="tiny muted">SGPA</span></div>
            <div class="tiny muted">CGPA ${r.cgpa.toFixed(2)}</div>
          </div>
        </div>`).join('')}
      </div>
      <p class="tiny muted" style="margin-top:12px">SEE results for the current semester are awaited.
        CIE marks are provisional until the VTU publishes the result.</p>`;
  };

  /* ------------------------------------------------------------------- NOTICES */
  V.notices = function (d) {
    const cat = S.noticeFilter || 'all';
    const items = cat === 'all' ? d.items : d.items.filter(n => n.category === cat);
    const cats = [['all', 'All'], ['exam', 'Exams'], ['academic', 'Academics'],
    ['fee', 'Fees'], ['event', 'Events'], ['circular', 'Circulars']];
    return `${backRow('Notices', d.unread ? `${d.unread} unread` : 'All caught up', `
        <button class="iconbtn" data-action="refresh" aria-label="Refresh">${UI.icon('refresh')}</button>`)}
      <div class="seg" style="margin-top:6px">
        ${cats.map(([k, l]) => `<button class="seg__btn ${cat === k ? 'seg__btn--on' : ''}"
          data-action="notice-filter" data-cat="${k}">${l}</button>`).join('')}
      </div>
      <div class="pad stack" style="margin-top:14px">
        ${items.map(n => `<button class="notice ${n.read ? '' : 'notice--unread'} ${S.openNotices[n.id] ? 'notice--open' : ''}"
          data-action="notice" data-id="${n.id}">
          <div class="rowflex" style="gap:6px">
            <div class="notice__cat" style="color:var(--maroon)">${e(n.category)}</div>
            ${n.pinned ? '<span class="pill pill--gold">Pinned</span>' : ''}
            ${n.read ? '' : '<span class="pill pill--danger" style="margin-left:auto">New</span>'}
          </div>
          <div class="notice__title">${e(n.title)}</div>
          <div class="notice__body">${e(n.body)}</div>
          <div class="notice__foot">${UI.icon('calendar', 'ic--sm')} ${e(n.date_label)}
            <span class="spacer"></span>
            <span>${e(n.published_by_name || 'AJIET office')}</span></div>
        </button>`).join('') || UI.empty('Nothing here', 'No notices in this category.', 'bell')}
      </div>`;
  };

  /* ---------------------------------------------------------------------- MORE */
  V.more = function () {
    const me = S.me;
    return `${brandRow('More', 'Account & app')}
      <div class="pad" style="padding-top:8px">
        <div class="card"><div class="card__body rowflex" style="gap:12px">
          <div class="avatar" style="width:48px;height:48px;border-radius:15px">${e(UI.initials(me.name))}</div>
          <div style="flex:1;min-width:0">
            <div class="bold">${e(me.name)}</div>
            <div class="small muted">${e(me.relation || '')} · +91 ${e((me.phone || '').slice(-10))}</div>
          </div>
          <button class="iconbtn" data-action="nav" data-to="settings">${UI.icon('settings')}</button>
        </div></div>

        ${S.children.length > 1 ? `<div class="section">
          ${sectionHead('Children')}
          <div class="rows">
            ${S.children.map(c => `<button class="row" data-action="set-child" data-id="${c.id}">
              <div class="row__icon">${UI.icon('cap')}</div>
              <div class="row__main">
                <div class="row__title">${e(c.name)}</div>
                <div class="row__sub">${e(c.usn)} · ${e(c.branch)} · Sem ${c.semester}-${e(c.section)}</div>
              </div>
              ${c.id === S.childId ? '<span class="pill pill--good">Viewing</span>' : UI.icon('chev-right', 'row__chev')}
            </button>`).join('')}
          </div></div>` : ''}

        <div class="section">
          ${sectionHead('Academics')}
          <div class="rows">
            ${[['profile', 'user', 'Student profile', 'USN, branch, mentor'],
        ['feedback', 'edit', 'Mentor feedback', 'Remarks and notes'],
        ['academics', 'chart', 'Marks & results', 'CIE, SEE, SGPA'],
        ['timetable', 'calendar', 'Timetable', 'Weekly class schedule']]
        .map(([to, ic, title, sub]) => `<button class="row" data-action="nav" data-to="${to}">
          <div class="row__icon">${UI.icon(ic)}</div>
          <div class="row__main"><div class="row__title">${title}</div>
            <div class="row__sub">${sub}</div></div>
          ${UI.icon('chev-right', 'row__chev')}</button>`).join('')}
          </div>
        </div>

        <div class="section">
          ${sectionHead('Fees & requests')}
          <div class="rows">
            <button class="row" data-action="nav" data-to="fees">
              <div class="row__icon">${UI.icon('rupee')}</div>
              <div class="row__main"><div class="row__title">Fee payments</div>
                <div class="row__sub">Instalments, dues and receipts</div></div>
              ${UI.icon('chev-right', 'row__chev')}</button>
            <button class="row" data-action="nav" data-to="leaves">
              <div class="row__icon">${UI.icon('calendar')}</div>
              <div class="row__main"><div class="row__title">Leave requests</div>
                <div class="row__sub">Apply and track approvals</div></div>
              ${UI.icon('chev-right', 'row__chev')}</button>
          </div>
        </div>

        <div class="section">
          ${sectionHead('App')}
          <div class="rows">
            <button class="row" data-action="toggle-theme">
              <div class="row__icon">${UI.icon(UI.theme() === 'dark' ? 'moon' : 'sun')}</div>
              <div class="row__main"><div class="row__title">Appearance</div>
                <div class="row__sub">${UI.theme() === 'dark' ? 'Dark' : 'Light'} theme</div></div>
              <span class="pill">${UI.theme() === 'dark' ? 'Dark' : 'Light'}</span>
            </button>
            <button class="row" data-action="install">
              <div class="row__icon">${UI.icon('download')}</div>
              <div class="row__main"><div class="row__title">Install app</div>
                <div class="row__sub">Add AJIET Pulse to your home screen</div></div>
              ${UI.icon('chev-right', 'row__chev')}</button>
            <button class="row" data-action="nav" data-to="about">
              <div class="row__icon">${UI.icon('info')}</div>
              <div class="row__main"><div class="row__title">About AJIET</div>
                <div class="row__sub">College, contact and app info</div></div>
              ${UI.icon('chev-right', 'row__chev')}</button>
            <button class="row" data-action="staff-login">
              <div class="row__icon">${UI.icon('users')}</div>
              <div class="row__main"><div class="row__title">Faculty / staff sign in</div>
                <div class="row__sub">Attendance, marks and notices panel</div></div>
              ${UI.icon('chev-right', 'row__chev')}</button>
            <button class="row" data-action="logout">
              <div class="row__icon" style="background:var(--danger-bg);color:var(--danger)">${UI.icon('logout')}</div>
              <div class="row__main"><div class="row__title" style="color:var(--danger)">Sign out</div>
                <div class="row__sub">Sign out of this device</div></div>
            </button>
          </div>
        </div>
        <p class="tiny muted center" style="margin:20px 0 6px">AJIET Pulse v1.0 · demo build</p>
      </div>`;
  };

  /* ------------------------------------------------------------------- PROFILE */
  V.profile = function (d) {
    const s = d.student;
    return `${backRow('Student profile', s.usn)}
      <div class="pad" style="padding-top:8px">
        <div class="card"><div class="card__body">
          <div class="rowflex" style="gap:13px">
            <div class="avatar" style="width:56px;height:56px;border-radius:18px;font-size:18px">${e(s.initials)}</div>
            <div style="flex:1;min-width:0">
              <div class="bold" style="font-size:17px">${e(s.name)}</div>
              <div class="small muted">${e(s.usn)} · ${e(s.branch)}</div>
              <div class="rowflex" style="gap:5px;margin-top:6px">
                <span class="pill pill--gold">Sem ${s.semester}</span>
                <span class="pill">Section ${e(s.section)}</span>
                ${s.hostelite ? '<span class="pill">Hostel</span>' : ''}
              </div>
            </div>
          </div>
          <div class="divider"></div>
          <div class="kv"><span class="kv__k">Branch</span><span class="kv__v">${e(s.branch_name)}</span></div>
          <div class="kv"><span class="kv__k">Batch</span><span class="kv__v">${e(s.batch)} · ${e(s.academic_year)}</span></div>
          <div class="kv"><span class="kv__k">Date of birth</span><span class="kv__v">${e(UI.date(s.dob, 'long'))}</span></div>
          <div class="kv"><span class="kv__k">Blood group</span><span class="kv__v">${e(s.blood_group || '—')}</span></div>
          <div class="kv"><span class="kv__k">College email</span><span class="kv__v trunc" style="max-width:60%">${e(s.email)}</span></div>
          <div class="kv"><span class="kv__k">Mobile</span><span class="kv__v">${e(s.phone)}</span></div>
          <div class="kv"><span class="kv__k">Bus route</span><span class="kv__v">${e(s.bus_route || 'Not availing')}</span></div>
          <div class="kv"><span class="kv__k">Address</span><span class="kv__v" style="max-width:62%">${e(s.address)}</span></div>
        </div></div>

        <div class="section">
          ${sectionHead('Mentor')}
          <div class="card"><div class="card__body">
            <div class="rowflex" style="gap:12px">
              <div class="avatar">${e(UI.initials(d.mentor.name))}</div>
              <div style="flex:1;min-width:0">
                <div class="bold small">${e(d.mentor.name)}</div>
                <div class="tiny muted">${e(d.mentor.designation)} · ${e(d.mentor.dept)}</div>
              </div>
            </div>
            <div class="rowflex" style="gap:8px;margin-top:12px">
              <a class="btn btn--quiet btn--sm" style="flex:1" href="tel:${e(d.mentor.phone)}">
                ${UI.icon('phone', 'ic--sm')} Call</a>
              <a class="btn btn--quiet btn--sm" style="flex:1" href="mailto:${e(d.mentor.email)}">
                ${UI.icon('mail', 'ic--sm')} Email</a>
            </div>
          </div></div>
        </div>

        <div class="section">
          ${sectionHead('Parent / guardian')}
          <div class="rows">
            ${d.parents.map(p => `<div class="row">
              <div class="row__icon">${UI.icon('user')}</div>
              <div class="row__main"><div class="row__title">${e(p.name)}</div>
                <div class="row__sub">${e(p.relation)} · +91 ${e(p.phone)}</div></div>
            </div>`).join('')}
          </div>
        </div>

        <div class="section">
          ${sectionHead('Institute')}
          <div class="card"><div class="card__body">
            <div class="bold small">${e(d.institute.name)}</div>
            <div class="tiny muted" style="margin-top:3px">${e(d.institute.address)}</div>
            <div class="tiny muted">${e(d.institute.affiliation)}</div>
            <div class="hairline" style="margin:11px 0"></div>
            <div class="rowflex" style="gap:8px">
              <a class="btn btn--quiet btn--sm" style="flex:1" href="tel:${e(d.institute.phone)}">
                ${UI.icon('phone', 'ic--sm')} Office</a>
              <a class="btn btn--quiet btn--sm" style="flex:1" href="${e(d.institute.website)}"
                 target="_blank" rel="noopener">${UI.icon('share', 'ic--sm')} Website</a>
            </div>
          </div></div>
        </div>
      </div>`;
  };

  /* ------------------------------------------------------------------ FEEDBACK */
  V.feedback = function (d) {
    const toneMap = { positive: ['pill--good', 'Appreciation'], concern: ['pill--danger', 'Needs attention'], info: ['pill--info', 'Update'] };
    return `${backRow('Mentor feedback', d.mentor.name)}
      <div class="pad" style="padding-top:8px">
        <div class="card"><div class="card__body">
          <div class="rowflex" style="gap:12px">
            <div class="avatar">${e(UI.initials(d.mentor.name))}</div>
            <div style="flex:1;min-width:0">
              <div class="bold small">${e(d.mentor.name)}</div>
              <div class="tiny muted">${e(d.mentor.designation)} · ${e(d.mentor.dept)}</div>
            </div>
            <a class="iconbtn" href="tel:${e(d.mentor.phone)}"
               style="background:var(--good-bg);color:var(--good)">${UI.icon('phone')}</a>
          </div>
        </div></div>

        <div class="section">
          ${sectionHead('Remarks')}
          <div class="stack">
            ${d.items.map(f => `<div class="card"><div class="card__body">
              <div class="rowflex" style="gap:6px">
                <span class="pill ${(toneMap[f.tone] || toneMap.info)[0]}">${(toneMap[f.tone] || toneMap.info)[1]}</span>
                <span class="spacer"></span>
                <span class="tiny muted">${e(f.date_label)}</span>
              </div>
              <p class="small" style="margin-top:9px;line-height:1.5">${e(f.message)}</p>
              <div class="tiny muted" style="margin-top:8px">— ${e(f.staff_name)}, ${e(f.designation)}</div>
            </div></div>`).join('') || UI.empty('No remarks yet', 'Mentor feedback will appear here.', 'edit')}
          </div>
        </div>
      </div>`;
  };

  /* ---------------------------------------------------------------------- FEES */
  V.fees = function (d) {
    const pctPaid = d.total ? d.paid / d.total * 100 : 0;
    return `${backRow('Fees', S.childName)}
      <div class="pad" style="padding-top:10px">
        <div class="card"><div class="card__body">
          <div class="stat__label">Academic year 2026-27</div>
          <div class="rowflex" style="align-items:flex-end;gap:8px;margin-top:4px">
            <div style="font-size:27px;font-weight:700;letter-spacing:-.03em">${UI.money(d.paid)}</div>
            <div class="small muted" style="padding-bottom:4px">paid of ${UI.money(d.total)}</div>
          </div>
          <div style="margin-top:12px">${UI.bar(pctPaid, d.due ? 'gold' : 'good')}</div>
          <div class="rowflex" style="margin-top:9px">
            <span class="pill ${d.due ? 'pill--warn' : 'pill--good'}">
              ${d.due ? UI.money(d.due) + ' outstanding' : 'Fully paid'}</span>
          </div>
        </div></div>

        <div class="section">
          ${sectionHead('Instalments')}
          <div class="stack">
            ${d.items.map(f => `<div class="card"><div class="card__body" style="padding:13px 14px">
              <div class="rowflex">
                <div style="flex:1;min-width:0">
                  <div class="bold small">${e(f.particulars)}</div>
                  <div class="tiny muted">${f.paid && !f.balance ? 'Receipt ' + e(f.receipt_no || '—') : 'Due ' + e(f.due_label)}</div>
                </div>
                <div class="right">
                  <div class="bold num">${UI.money(f.total)}</div>
                  <div style="margin-top:4px">${UI.statusPill(f.state)}</div>
                </div>
              </div>
              ${f.balance > 0 ? `<div class="rowflex" style="margin-top:9px">
                <span class="tiny" style="color:var(--warn)">${UI.money(f.balance)} remaining
                  ${f.days_left < 0 ? '· overdue' : f.days_left <= 10 ? '· due in ' + f.days_left + ' days' : ''}</span>
              </div>` : ''}
            </div></div>`).join('')}
          </div>
        </div>
        <div class="card" style="margin-top:12px"><div class="card__body rowflex" style="gap:9px">
          ${UI.icon('info')}<div class="tiny muted">${e(d.note)}</div>
        </div></div>
      </div>`;
  };

  /* -------------------------------------------------------------------- LEAVES */
  V.leaves = function (d) {
    return `${backRow('Leave requests', S.childName)}
      <div class="pad" style="padding-top:10px">
        <div class="stack">
          ${d.items.map(l => `<div class="card"><div class="card__body">
            <div class="rowflex">
              <div style="flex:1">
                <div class="bold small">${e(l.from_label)}${l.from_date !== l.to_date ? ' → ' + e(l.to_label) : ''}</div>
                <div class="tiny muted">Applied ${e(UI.date(l.applied_on, 'short'))}</div>
              </div>
              ${UI.statusPill(l.status)}
            </div>
            <p class="small" style="margin-top:9px">${e(l.reason)}</p>
            ${l.remark ? `<div class="tiny muted" style="margin-top:6px">Mentor: ${e(l.remark)}</div>` : ''}
          </div></div>`).join('') || UI.empty('No leave requests', 'Apply when your child needs leave.', 'calendar')}
        </div>
      </div>
      <button class="fab" data-action="leave-new">${UI.icon('plus', 'ic--sm')} Apply for leave</button>`;
  };

  V.leaveForm = function () {
    const today = new Date().toISOString().slice(0, 10);
    return `<form data-action="leave-submit">
      <label class="field">
        <span class="field__label">From</span>
        <input class="input" type="date" name="from_date" value="${today}" required>
      </label>
      <label class="field" style="margin-top:10px">
        <span class="field__label">To</span>
        <input class="input" type="date" name="to_date" value="${today}" required>
      </label>
      <label class="field" style="margin-top:10px">
        <span class="field__label">Reason</span>
        <textarea class="textarea" name="reason" placeholder="e.g. Fever — medical certificate will be submitted"
          maxlength="240" required></textarea>
      </label>
      <p class="field__hint">Requests go to the class teacher and mentor. Approved leave is marked as on-duty.</p>
      <button class="btn" style="margin-top:14px" type="submit">Send request</button>
    </form>`;
  };

  /* ------------------------------------------------------------------ SETTINGS */
  V.settings = function () {
    const theme = UI.theme();
    return `${backRow('Settings')}
      <div class="pad" style="padding-top:10px">
        <div class="rows">
          ${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'settings', 'Match phone']]
        .map(([k, ic, label]) => `<button class="row" data-action="set-theme" data-theme="${k}">
          <div class="row__icon">${UI.icon(ic)}</div>
          <div class="row__main"><div class="row__title">${label}</div></div>
          ${theme === k ? '<span class="pill pill--good">Selected</span>' : ''}
        </button>`).join('')}
        </div>
        <div class="section">
          ${sectionHead('Data')}
          <div class="rows">
            <button class="row" data-action="clear-cache">
              <div class="row__icon">${UI.icon('refresh')}</div>
              <div class="row__main"><div class="row__title">Clear offline data</div>
                <div class="row__sub">Removes cached academic data from this device</div></div>
            </button>
            <button class="row" data-action="logout">
              <div class="row__icon" style="background:var(--danger-bg);color:var(--danger)">${UI.icon('logout')}</div>
              <div class="row__main"><div class="row__title" style="color:var(--danger)">Sign out</div></div>
            </button>
          </div>
        </div>
        <p class="tiny muted" style="margin-top:18px">AJIET Pulse v1.0 · demo build<br>
          Attendance and marks shown are sample data for demonstration.</p>
      </div>`;
  };

  V.about = function (meta) {
    const i = meta.institute;
    return `${backRow('About', 'AJIET Pulse')}
      <div class="pad" style="padding-top:10px">
        <div class="card"><div class="card__body center">
          <img src="/assets/ajiet-logo.svg" alt="AJIET" style="height:44px;margin:6px auto 14px">
          <div class="bold">${e(i.name)}</div>
          <div class="tiny muted" style="margin-top:4px">${e(i.tagline)}</div>
          <div class="tiny muted" style="margin-top:2px">${e(i.address)}</div>
        </div></div>
        <div class="rows" style="margin-top:12px">
          <a class="row" href="tel:${e(i.phone)}">
            <div class="row__icon">${UI.icon('phone')}</div>
            <div class="row__main"><div class="row__title">College office</div>
              <div class="row__sub">${e(i.phone)}</div></div>
            ${UI.icon('chev-right', 'row__chev')}</a>
          <a class="row" href="mailto:${e(i.email)}">
            <div class="row__icon">${UI.icon('mail')}</div>
            <div class="row__main"><div class="row__title">Email</div>
              <div class="row__sub">${e(i.email)}</div></div>
            ${UI.icon('chev-right', 'row__chev')}</a>
          <a class="row" href="${e(i.website)}" target="_blank" rel="noopener">
            <div class="row__icon">${UI.icon('share')}</div>
            <div class="row__main"><div class="row__title">Website</div>
              <div class="row__sub">${e(i.website.replace('https://', ''))}</div></div>
            ${UI.icon('chev-right', 'row__chev')}</a>
        </div>
        <div class="card" style="margin-top:12px"><div class="card__body">
          <div class="tiny muted">${e(i.affiliation)}</div>
          <div class="hairline" style="margin:10px 0"></div>
          <div class="tiny muted">AJIET Pulse v1.0 — parent companion app.
            Built as a demonstration of the InPulse Parents App feature set for AJIET.
            Not an official college release.</div>
        </div></div>
      </div>`;
  };

  /* --------------------------------------------------------------- STAFF LOGIN */
  V.staffLogin = function (meta, err) {
    const demo = meta && meta.demo_logins;
    return `${backRow('Faculty sign in', 'Attendance · marks · notices')}
      <div class="pad" style="padding-top:16px">
        <form class="card"><div class="card__body" data-action="staff-submit">
          <div class="bold" style="font-size:16px;margin-bottom:4px">Staff portal</div>
          <p class="small muted" style="margin-bottom:14px">For AJIET faculty and department staff.</p>
          <label class="field">
            <span class="field__label">Staff ID or email</span>
            <input class="input" name="staff_code" placeholder="AJ-FAC-000" autocomplete="username">
          </label>
          <label class="field" style="margin-top:10px">
            <span class="field__label">Password</span>
            <input class="input" type="password" name="password" placeholder="••••••••" autocomplete="current-password">
          </label>
          <div class="field__err" ${err ? '' : 'hidden'}>${e(err || '')}</div>
          <button class="btn" style="margin-top:14px" type="submit">Sign in</button>
          ${demo ? `<div class="otp-demo" style="margin-top:12px">${UI.icon('info', 'ic--sm')}
            <div>Demo: <b>${e(demo.faculty)}</b> or <b>${e(demo.admin)}</b> ·
              password <b>${e(demo.staff_password)}</b></div></div>` : ''}
          <div class="divider"></div>
          <button class="btn btn--ghost" type="button" data-action="nav" data-to="login">Parent sign in</button>
        </div></form>
      </div>`;
  };

  window.Views = V;
})();
