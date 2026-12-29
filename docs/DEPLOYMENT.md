# Running it for real

Three stages: **local demo → college LAN/VPS → Play Store listing**.

---

## 1. Local (5 minutes)

```bash
cd ajiet-pulse
python3 server/seed.py
PORT=8000 ./run.sh
```

Requirements: Python 3.10+ (nothing else). The SQLite file is created at
`data/ajiet.db`. Re-run `seed.py` to reset to fresh demo data.

To let phones on the same Wi-Fi reach it, the server already binds `0.0.0.0`; find
the laptop's IP and open `http://192.168.x.x:8000` on the phone. Android Chrome
will offer **Install app** — that is the whole "APK" story for a pilot.

---

## 2. Hosting on a VPS (production-ish)

Minimum: 1 vCPU / 1 GB RAM / 10 GB disk (₹400–₹800/month in Bengaluru region).

```bash
# on Ubuntu 22.04+
sudo apt install -y python3 nginx certbot python3-certbot-nginx
sudo mkdir -p /opt/ajiet-pulse && sudo chown $USER /opt/ajiet-pulse
# copy the project, then:
cd /opt/ajiet-pulse && python3 server/seed.py   # or import real data
```

`/etc/systemd/system/ajiet-pulse.service`

```ini
[Unit]
Description=AJIET Pulse
After=network.target

[Service]
User=www-data
WorkingDirectory=/opt/ajiet-pulse
Environment=PORT=8000
Environment=DEMO_MODE=0
Environment=QUIET=1
ExecStart=/usr/bin/python3 server/app.py
Restart=always

[Install]
WantedBy=multi-user.target
```

`/etc/nginx/sites-available/ajiet-pulse`

```nginx
server {
  server_name pulse.ajiet.edu.in;
  client_max_body_size 2m;

  location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
sudo systemctl enable --now ajiet-pulse
sudo ln -s /etc/nginx/sites-available/ajiet-pulse /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d pulse.ajiet.edu.in     # HTTPS is required for PWA install
```

Backups: `sqlite3 data/ajiet.db ".backup /backup/ajiet-$(date +%F).db"` nightly via cron.

### Before real students exist in it — mandatory changes

| # | Item | Where |
| --- | --- | --- |
| 1 | Hash staff passwords (argon2/bcrypt) instead of plain text | `server/seed.py`, `h_staff_login` |
| 2 | Replace demo OTP with a real SMS gateway (MSG91 / Karix / AWS SNS) and `DEMO_MODE=0` | `h_send_otp` |
| 3 | Rate-limit `/api/auth/*` per IP and per phone; lock after 5 attempts (partly done) | `handle_api` |
| 4 | Rotate session tokens on privilege change, add refresh/expiry UI | `sessions` |
| 5 | Audit log table for every write (who marked what, when) | new `audit` table |
| 6 | Consent capture + privacy policy page (DPDP Act 2023 — children's data) | new screen |
| 7 | Restrict staff to their own subjects server-side (currently the API honours it, keep it) | `staff_classes` |
| 8 | Real TLS, HSTS, CSP headers, `Secure`/`HttpOnly` cookies or short-lived bearer tokens | nginx + handler |
| 9 | Move to PostgreSQL if concurrent writers exceed a few dozen | schema port |
| 10 | Restore drill: verify the nightly backup actually restores | ops |

---

## 3. Play Store listing (Trusted Web Activity)

The app is already a PWA, so an Android package is a thin wrapper. Requires
Node 18+, JDK 17 and Android SDK (or use PWABuilder in a browser instead).

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://pulse.ajiet.edu.in/manifest.webmanifest
# package id: education.ajiet.pulse      (must be your own, never reuse someone else's)
bubblewrap build
# → app-release-signed.apk / .aab
```

Then publish the `.aab` in Play Console. Checklist that Play enforces:

* Package name unique to the college; **do not reuse** `education.inpulse.guardian`.
* Privacy policy URL + Data safety form (this app collects a phone number, a
  student's academic record and device activity — declare all three).
* Content rating, target audience declaration (not primarily for children).
* Signed AAB with a keystore you keep safe; enable Play App Signing.
* Screenshots: phone (min 2), 512×512 icon, 1024×500 feature graphic.
  `web/icons/icon-512.png` and screenshots of Home/Attendance/Academics are enough
  to start.
* Digital Asset Links file at `/.well-known/assetlinks.json` so the TWA opens
  without the browser bar.

Alternatively skip the store entirely: send parents the HTTPS link on WhatsApp,
they tap **Install**. Updates ship instantly, no review queue, no 100 MB download.

---

## 4. Wiring it to the college ERP later

Two clean options, both keep the parent app untouched:

1. **Sync job** (recommended first): a cron script pulls attendance and CIE marks
   from the ERP (or a Google Sheet maintained by exam cell) and upserts into
   `attendance` / `assessments`. ~150 lines, no vendor cooperation needed beyond
   an export.
2. **Replace the data layer**: point `db()` at the ERP's read replica and keep the
   API contract in `server/app.py`. The front-end does not change at all.

---

## 5. Operational notes

* **Offline**: the service worker caches the shell; the app caches the last JSON
  per endpoint in `localStorage` and shows a "saved data" banner. Cleared from
  More → Settings → Clear offline data.
* **Logs**: `journalctl -u ajiet-pulse -f`. Set `QUIET=1` to suppress per-request
  lines.
* **Versioning**: bump `VERSION` in `web/sw.js` on every deploy or phones will keep
  serving the old shell from cache.
* **Load**: SQLite handles a few hundred parents comfortably; attendance marking
  by 40 faculty at 9 a.m. is the only write burst — WAL mode is already enabled.
