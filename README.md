# AJIET Pulse — parent app for A J Institute of Engineering and Technology

A working parent/guardian companion app for **AJIET, Mangaluru**, built to the same
feature set as the *InPulse Parents App* on Google Play: child profile, timetable,
subject-wise attendance, CIE/SEE marks, assignments, mentor feedback and college
notices — plus a staff panel for faculty to feed it.

Everything here is original code. It runs on **Python 3 + SQLite only** (no pip
installs, no Node, no build step), and the client is an installable **PWA** so it
works on any Android phone, iPhone or desktop browser.

```
parent app   →  http://localhost:8000/
staff panel  →  http://localhost:8000/admin
```

---

## Quick start

```bash
cd ajiet-pulse
python3 server/seed.py     # build the demo database (do this once)
./run.sh                   # serves on :8000  (PORT=8080 ./run.sh to change)
```

**Demo logins**

| Role | Credential | What they see |
| --- | --- | --- |
| Parent | `9845012345` | Two children: Gagana Bhandary (CSE, Sem 5-A) and Tejas Acharya (ISE, Sem 3-B) |
| Parent | `9845098765` | A second family (single child) |
| Faculty | `AJ-FAC-124` / `ajiet@123` | Prof. Sandhya Kamath — CN + CN Lab: attendance, CIE entry, mentor notes |
| Admin | `AJ-FAC-101` / `ajiet@123` | Principal — sees every subject |

> The OTP is displayed on screen in demo mode (`DEMO_MODE=1`). Set
> `DEMO_MODE=0` to stop returning it and wire a real SMS gateway (see
> `docs/DEPLOYMENT.md`).

Reset the data any time with `python3 server/seed.py` — dates are generated
relative to *today*, so the app always looks current.

---

## Screens

| | | |
| --- | --- | --- |
| [![Sign in](docs/screenshots/01-sign-in.png)](docs/screenshots/01-sign-in.png) | [![Home](docs/screenshots/03-home.png)](docs/screenshots/03-home.png) | [![Attendance](docs/screenshots/04-attendance.png)](docs/screenshots/04-attendance.png) |
| Sign in with OTP | Home — alerts, today, week | Attendance per subject |
| [![Calendar](docs/screenshots/05-attendance-calendar.png)](docs/screenshots/05-attendance-calendar.png) | [![CIE](docs/screenshots/06-cie-marks.png)](docs/screenshots/06-cie-marks.png) | [![Timetable](docs/screenshots/07-timetable.png)](docs/screenshots/07-timetable.png) |
| Month calendar | CIE marks per subject | Weekly timetable |
| [![Notice](docs/screenshots/09-notices.png)](docs/screenshots/09-notices.png) | [![Fees](docs/screenshots/10-fees.png)](docs/screenshots/10-fees.png) | [![Dark](docs/screenshots/12-dark-mode.png)](docs/screenshots/12-dark-mode.png) |
| Notices | Fees | Dark mode |

Staff panel: [overview](docs/screenshots/20-staff-overview.png) ·
[mark attendance](docs/screenshots/21-staff-attendance.png) ·
[CIE entry](docs/screenshots/22-staff-cie.png) ·
[notices](docs/screenshots/23-staff-notices.png) ·
[students](docs/screenshots/24-staff-students.png)

---

## What is inside

```
ajiet-pulse/
├── run.sh                     one-command start
├── server/
│   ├── app.py                 HTTP API + static server (Python stdlib only)
│   ├── schema.sql             SQLite schema (17 tables)
│   └── seed.py                realistic demo data for AJIET CSE-5A / ISE-3B
├── web/
│   ├── index.html             parent app shell + SVG icon sprite
│   ├── admin.html             staff panel shell
│   ├── css/app.css            design system (maroon #65040F + gold + paper)
│   ├── css/admin.css          staff panel layout
│   ├── js/api.js              fetch client, token, offline cache
│   ├── js/ui.js               formatting, icons, sheets, toasts, skeletons
│   ├── js/views.js            every parent screen
│   ├── js/app.js              router, auth, event wiring
│   ├── js/admin.js            staff panel screens
│   ├── js/pwa.js, sw.js       service worker + offline shell
│   ├── manifest.webmanifest   installable app metadata + shortcuts
│   ├── icons/                 app icons generated from the AJIET crest
│   └── assets/                official AJIET logo + campus photography
└── docs/
    ├── screenshots/           17 captured screens (parent app + staff panel)
    ├── FEATURES.md            feature parity vs InPulse, screen by screen
    ├── DEPLOYMENT.md          host it, and ship it to Play Store as a TWA
    ├── ROADMAP.md             demo → production, phase by phase
    └── PROPOSAL.md            one-page pitch for the college management
```

---

## Parent app (mobile, installable)

* **Sign in** with the registered mobile number + OTP. One number can hold
  several children; a switcher sits on the home header.
* **Home** — attendance ring with trend, CIE average, pending work, alert cards
  (shortage / fee due / overdue assignment / exam countdown), today's class
  timeline with live “Now / Next” state, weekly attendance strip, latest notices,
  mentor card with one-tap call.
* **Attendance** — subject-wise bars with P/A percentage, theory-vs-lab split,
  “can miss N more classes” / “attend N classes to reach 85%” guidance, the VTU
  85% rule and 75% condonation floor, a colour-coded month calendar, week-on-week
  trend, and a day-by-day log.
* **Academics** — CIE breakdown per subject (Test 1, Test 2, Quiz, Assignment,
  lab record + lab test, with the formula shown), assignment tracker, full weekly
  timetable, SEE timetable with countdowns, SGPA/CGPA history.
* **Notices** — filter by exam / academic / fee / event / circular, pinned items,
  per-notice read state.
* **More** — student profile, mentor feedback timeline, fees (instalments,
  receipts, outstanding), leave requests (apply → teacher decides), dark mode,
  install prompt, staff sign-in, sign out.

Details that make it feel like a real app: skeleton loaders, bottom sheets,
haptic feedback, offline banner with cached data, install prompt, safe-area
padding, 360 px→desktop responsive shell, full dark theme.

## Staff panel (desktop/tablet)

* Overview: my subjects, subjects marked today, pending leave requests, students
  below 85%, shortage list, latest notices, class list with a “Mark” shortcut.
* **Attendance** — pick subject + date + period, P/A/L/OD toggles, all-present
  shortcut, live counts, save (upsert; re-saving edits instead of duplicating).
* **CIE marks** — pick subject + assessment + max marks, spreadsheet-style entry,
  blanks left untouched, marks capped at max.
* **Notices** — publish to all or a specific semester, pin to top, delete.
* **Mentor notes** — tone (appreciation / attention / update) + category; lands
  in the parent's feedback timeline immediately.
* **Students** — search by name/USN, per-student attendance and note history.
* **Leave requests** — approve or reject.

---

## API surface

All endpoints are JSON. `Authorization: Bearer <token>` after sign-in.
Parent tokens can only read their own children — every child route is scoped and
checked server-side.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/meta` | institute info, period timings, thresholds, demo logins |
| POST | `/api/auth/otp` | send OTP to a registered parent number |
| POST | `/api/auth/verify` | verify OTP → token + children |
| POST | `/api/staff/login` | staff ID + password → token |
| GET | `/api/me` | current user (+ children) |
| POST | `/api/auth/logout` | revoke token |
| GET | `/api/child/{id}/dashboard` | home screen payload |
| GET | `/api/child/{id}/attendance?days=60` | subject summary, calendar, weekly trend |
| GET | `/api/child/{id}/academics` | CIE, assignments, SEE timetable, results |
| GET | `/api/child/{id}/timetable` | weekly timetable with live class state |
| GET | `/api/child/{id}/notices` | notices with read state |
| POST | `/api/notices/{id}/read` | mark read |
| GET | `/api/child/{id}/feedback` | mentor remarks |
| GET | `/api/child/{id}/fees` | instalments and balance |
| GET | `/api/child/{id}/profile` | student, mentor, guardians, institute |
| GET/POST | `/api/child/{id}/leaves` | list / apply for leave |
| GET | `/api/staff/overview` | dashboard, classes, shortage list |
| GET | `/api/staff/roster?subject_id&date&period` | class list + current marks |
| POST | `/api/staff/attendance` | save attendance |
| GET/POST | `/api/staff/cie` | read / save assessment marks |
| GET/POST | `/api/staff/notices` | list / publish |
| DELETE | `/api/staff/notices/{id}` | delete |
| GET/POST | `/api/staff/feedback` | list / add mentor note |
| GET | `/api/staff/students?q=` | search |
| GET | `/api/staff/student/{id}` | attendance + notes for one student |
| GET/PATCH | `/api/staff/leaves` | list / approve or reject |

## Data model highlights

* VTU conventions are modelled directly: 85% attendance requirement with a 75%
  condonation floor, CIE = `((Test 1 + Test 2) / 2 ÷ 25 × 30) + Quiz 10 +
  Assignment 10` out of 50, SEE timetable per branch/semester, SGPA/CGPA history,
  USN format `4AJ<year><branch><number>`.
* Attendance is stored per student × subject × date × period, so a lab block
  (2 periods) and the theory hours of the same day stay distinguishable.
* Two sections are seeded (CSE Sem 5-A with 30 students, ISE Sem 3-B with 24) so
  the staff panel has a realistic roster to mark.

## Honest notes about this build

* **Demo data.** Students, marks, fees and notices are generated, not real.
  Subject codes follow the VTU 2022 scheme closely but are illustrative — replace
  them with AJIET's actual scheme/ERP export before any real use.
* **Auth is demo-grade.** Passwords are stored in plain text and the OTP is
  returned to the client in demo mode so you can log in. Both must change before
  production; see the checklist in `docs/DEPLOYMENT.md`.
* **No ERP integration.** InPulse talks to a college ERP; this app owns its own
  SQLite data and exposes write endpoints a faculty member uses instead. Wiring it
  to AJIET's ERP (`ajgroup.dhi-edu.com`) or a Google Sheet import is Phase 3 in
  the roadmap.
* **Branding.** The AJIET crest and campus photos are fetched from
  `ajiet.edu.in` and used here only as a demonstration for the institute. Get
  written permission from the college before publishing anything publicly.

## Relation to the InPulse app and the REA repo

[`morluto/rea`](https://github.com/morluto/rea) is *Reverse Engineer Anything* — a
local MCP toolkit that lets a coding agent open a built APK in Hopper/Ghidra and
read its internals. It needs the APK and native tooling on the machine running it,
and it exists to explain how software works, not to hand you someone else's code.

This project therefore takes the honest route: it reproduces the **feature set**
described on InPulse's public Play listing, re-thought for AJIET and for VTU's
academic rules, with an interface designed from scratch. Nothing is copied from
the InPulse binary.

### Built by [@Rihana010](https://github.com/Rihana010)
> *"If the college won't build an app, I'll do it myself."* — Born out of my own frustration with the lack of a college app.
