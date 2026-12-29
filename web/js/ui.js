/* AJIET Pulse - UI helpers: formatting, icons, sheets, toasts, skeletons */
(function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const UI = {
    /* ------------------------------------------------------------- formatting */
    esc(s) {
      return String(s === null || s === undefined ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    pct(v, digits) {
      if (v === null || v === undefined) return '—';
      return Number(v).toFixed(digits === undefined ? 1 : digits) + '%';
    },
    num(v, digits) {
      if (v === null || v === undefined) return '—';
      const n = Number(v);
      return digits ? n.toFixed(digits) : String(Math.round(n * 10) / 10);
    },
    money(v) {
      const n = Math.round(Number(v) || 0);
      return '₹' + n.toLocaleString('en-IN');
    },
    date(iso, style) {
      if (!iso) return '—';
      const d = new Date(iso + 'T00:00:00');
      if (style === 'long') return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
      if (style === 'short') return `${d.getDate()} ${MON[d.getMonth()]}`;
      if (style === 'dow') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
      return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
    },
    ago(days) {
      if (days === 0) return 'Today';
      if (days === 1) return 'Yesterday';
      if (days < 0) return 'in ' + Math.abs(days) + ' days';
      if (days < 7) return days + ' days ago';
      if (days < 30) return Math.floor(days / 7) + ' week' + (days < 14 ? '' : 's') + ' ago';
      return Math.floor(days / 30) + ' month' + (days < 60 ? '' : 's') + ' ago';
    },
    dueLabel(days) {
      if (days === 0) return 'Due today';
      if (days === 1) return 'Due tomorrow';
      if (days > 1) return 'Due in ' + days + ' days';
      if (days === -1) return 'Overdue by 1 day';
      return 'Overdue by ' + Math.abs(days) + ' days';
    },
    initials(name) {
      return String(name || '').trim().split(/\s+/).slice(0, 2)
        .map(w => w[0]).join('').toUpperCase();
    },
    titleCase(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; },

    /* ------------------------------------------------------------------ icons */
    icon(name, cls, size) {
      const style = size ? ` style="width:${size}px;height:${size}px"` : '';
      return `<svg class="ic ${cls || ''}"${style} aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="1.75" stroke-linecap="round"
        stroke-linejoin="round"><use href="#i-${name}"/></svg>`;
    },

    /* ------------------------------------------------------------------ pieces */
    ring(percent, opts) {
      const o = opts || {};
      const p = percent === null || percent === undefined ? 0 : percent;
      const tone = o.tone || (p >= 85 ? 'good' : p >= 75 ? 'warn' : 'danger');
      const color = tone === 'good' ? 'var(--good)' : tone === 'warn' ? 'var(--warn)' : 'var(--danger)';
      const size = o.size || 92;
      const label = o.label !== undefined ? o.label : (percent === null ? '—' : p.toFixed(1) + '%');
      return `<div class="ring" style="--p:${Math.max(0, Math.min(100, p))};--size:${size}px;--ring-c:${color}">
        <div class="ring__label">
          <div class="ring__value" style="font-size:${size > 100 ? 23 : 19}px">${label}</div>
          ${o.caption ? `<div class="ring__unit">${UI.esc(o.caption)}</div>` : ''}
        </div></div>`;
    },
    statusPill(status) {
      const map = {
        good: ['pill--good', 'On track'],
        condonation: ['pill--warn', 'Condonation'],
        shortage: ['pill--danger', 'Shortage'],
        present: ['pill--good', 'Present'],
        absent: ['pill--danger', 'Absent'],
        late: ['pill--warn', 'Late'],
        od: ['pill--info', 'On duty'],
        pending: ['pill--warn', 'Pending'],
        submitted: ['pill--info', 'Submitted'],
        graded: ['pill--good', 'Graded'],
        approved: ['pill--good', 'Approved'],
        rejected: ['pill--danger', 'Rejected'],
        due: ['pill--warn', 'Due'],
        paid: ['pill--good', 'Paid'],
        overdue: ['pill--danger', 'Overdue'],
      };
      const cfg = map[status] || ['', UI.titleCase(status || '—')];
      return `<span class="pill ${cfg[0]}">${UI.esc(cfg[1])}</span>`;
    },
    bar(percent, tone, thin) {
      const p = Math.max(0, Math.min(100, Number(percent) || 0));
      const t = tone ? ' bar--' + tone : '';
      return `<div class="bar${t}${thin ? ' bar--thin' : ''}"><i style="width:${p}%"></i></div>`;
    },
    skeletonList(n, h) {
      let out = '<div class="stack">';
      for (let i = 0; i < (n || 3); i++) {
        out += `<div class="card"><div class="card__body">
          <div class="skeleton" style="height:${h || 12}px;width:45%"></div>
          <div class="skeleton" style="height:12px;width:70%;margin-top:9px"></div>
        </div></div>`;
      }
      return out + '</div>';
    },
    skeletonScreen() {
      return `<div class="pad" style="padding-top:18px">
        <div class="card"><div class="card__body rowflex" style="gap:16px">
          <div class="skeleton" style="width:92px;height:92px;border-radius:50%"></div>
          <div style="flex:1">
            <div class="skeleton" style="height:16px;width:60%"></div>
            <div class="skeleton" style="height:12px;width:85%;margin-top:10px"></div>
            <div class="skeleton" style="height:12px;width:40%;margin-top:8px"></div>
          </div></div></div>
        <div class="grid2" style="margin-top:12px">
          <div class="skeleton" style="height:74px;border-radius:14px"></div>
          <div class="skeleton" style="height:74px;border-radius:14px"></div>
        </div>
        ${UI.skeletonList(2)}
      </div>`;
    },
    empty(title, text, icon) {
      return `<div class="empty">
        <div class="empty__icon">${UI.icon(icon || 'inbox')}</div>
        <div class="empty__title">${UI.esc(title)}</div>
        ${text ? `<div class="empty__text">${UI.esc(text)}</div>` : ''}
      </div>`;
    },

    /* ------------------------------------------------------------------ toasts */
    toast(message, tone) {
      const host = document.getElementById('toast-host');
      if (!host) return;
      const el = document.createElement('div');
      el.className = 'toast' + (tone ? ' toast--' + tone : '');
      el.innerHTML = `${tone === 'good' ? UI.icon('check') : tone === 'danger' ? UI.icon('alert') : ''}
        <span>${UI.esc(message)}</span>`;
      host.appendChild(el);
      setTimeout(() => {
        el.style.transition = 'opacity .25s, transform .25s';
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        setTimeout(() => el.remove(), 260);
      }, 2600);
    },

    /** bottom sheet; returns the sheet element so callers can wire events */
    sheet(opts) {
      UI.closeSheet();
      const scrim = document.createElement('div');
      scrim.className = 'sheet-scrim';
      scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
        <div class="sheet__grip"></div>
        ${opts.title ? `<div class="sheet__title">${UI.esc(opts.title)}</div>` : ''}
        ${opts.sub ? `<div class="sheet__sub">${UI.esc(opts.sub)}</div>` : ''}
        ${opts.html || ''}
      </div>`;
      scrim.addEventListener('click', e => { if (e.target === scrim) UI.closeSheet(); });
      document.body.appendChild(scrim);
      document.body.style.overflow = 'hidden';
      if (opts.onMount) opts.onMount(scrim.querySelector('.sheet'));
      return scrim.querySelector('.sheet');
    },
    closeSheet() {
      const s = document.querySelector('.sheet-scrim');
      if (s) s.remove();
      document.body.style.overflow = '';
    },
    confirm(opts) {
      return new Promise(resolve => {
        const sheet = UI.sheet({
          title: opts.title,
          html: `<p class="small muted" style="margin-bottom:16px">${UI.esc(opts.text || '')}</p>
            <div class="stack">
              <button class="btn" data-yes>${UI.esc(opts.confirm || 'Confirm')}</button>
              <button class="btn btn--ghost" data-no>Cancel</button>
            </div>`,
        });
        sheet.querySelector('[data-yes]').onclick = () => { UI.closeSheet(); resolve(true); };
        sheet.querySelector('[data-no]').onclick = () => { UI.closeSheet(); resolve(false); };
      });
    },

    haptic(ms) {
      if (navigator.vibrate) navigator.vibrate(ms || 8);
    },

    /* --------------------------------------------------------------- theme */
    theme() { return localStorage.getItem('ajiet.theme') || 'system'; },
    applyTheme() {
      const t = UI.theme();
      const dark = t === 'dark' || (t === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#141011' : '#65040f');
    },
    setTheme(t) {
      localStorage.setItem('ajiet.theme', t);
      UI.applyTheme();
    },
  };

  window.UI = UI;
})();
