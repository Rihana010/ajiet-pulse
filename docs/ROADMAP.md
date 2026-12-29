# Roadmap — demo to a live AJIET release

The build in this repo is Phase 1 complete. Everything below is sequenced so the
college can stop at any stage and still have something useful.

---

## Phase 1 — Working demo ✅ (done)

* Parent app: sign-in, home, attendance, academics, notices, mentor notes, fees,
  leave requests, profile, dark mode, installable PWA, offline cache.
* Staff panel: attendance marking, CIE entry, notices publishing, mentor notes,
  student lookup, leave approval.
* Seeded AJIET data: CSE Sem 5-A (30 students) and ISE Sem 3-B (24 students),
  VTU-style subjects, timetable, CIE components, SEE timetable, fee instalments.
* Zero-dependency backend, one command to run.

**Use it for:** showing the principal/HoD, a pilot with one section, a college
fest demo, an intern/final-year project submission.

---

## Phase 2 — Pilot with one department (2–3 weeks)

| Task | Owner | Output |
| --- | --- | --- |
| Import one real section (roll numbers, names, parents' mobiles) | exam cell | CSV → `seed_import.py` |
| Real SMS OTP (MSG91/Karix), `DEMO_MODE=0` | IT cell | parents can sign in for real |
| Password hashing + audit log + rate limits | dev | safe to expose on the internet |
| Nginx + HTTPS + nightly SQLite backup | IT cell | `pulse.ajiet.edu.in` |
| Onboard 3–4 faculty to mark attendance daily | HoD | data actually stays current |
| Parent feedback session (30 parents, WhatsApp group) | dev | list of top 5 irritations |

**Success metric:** ≥70% of parents in the pilot section open the app at least
3 times a week; ≥90% of scheduled classes marked within 24 hours.

---

## Phase 3 — Real data plumbing (4–6 weeks)

1. **ERP sync** — pull attendance, CIE marks and exam timetable from the college
   ERP (`ajgroup.dhi-edu.com`) or a maintained sheet; upsert into SQLite, keep a
   `source` + `synced_at` column so conflicts are visible.
2. **Exam cell module** — SEE timetable upload, hall-ticket eligibility computed
   from attendance (75% / 85% rules), bulk notice to a semester.
3. **Result publishing** — semester result import (SGPA/CGPA + backlog count) with
   a publish/unpublish switch and a preview before parents see it.
4. **Multi-department rollout** — branches, sections, mentors as importable
   reference data instead of hard-coded seed rows.
5. **Roles** — HoD (sees department), exam cell, accounts (fee edits), principal.

---

## Phase 4 — Things parents will ask for next (quarter 2)

* Push notifications (FCM web push) for notices and shortage warnings — the
  single biggest retention feature.
* Kannada language toggle (strings are already centralised in `views.js`).
* Online fee payment via Razorpay / ICICI PG under the trust's merchant account.
* Attendance correction request flow (parent raises → teacher verifies).
* Mentor appointment slots + chat with a moderation policy.
* Bus route live status, hostel leave/out-pass, library dues.
* Internal marks analytics: rank in section (opt-in), subject-wise weak topics.
* Offline-first sync for faculty marking (mark in a lab with no signal, push later).

---

## Phase 5 — Institutional maturity (year 2)

* **DPDP Act 2023 compliance pack**: consent notices in Kannada + English, data
  retention schedule, deletion request flow, grievance officer, breach SOP.
* **Play Store + App Store** release via TWA/Bubblewrap and a Capacitor iOS build.
* SSO with the college's Google Workspace for staff; OTP fallback for parents.
* Analytics dashboard for the principal: attendance heatmaps by department,
  subject-wise CIE distributions, notice read rates, parent engagement.
* Load test for 3,000 students / 6,000 parents; move to PostgreSQL with connection
  pooling if writes contend.
* Annual security review: pen test, dependency audit, backup restore drill.

---

## Known-good next steps for whoever picks this up

1. `server/seed.py` → replace `PB` demo generation with a CSV importer.
2. `server/app.py` → move `cie_for_subject()` and `attendance_summary()` into a
   `rules.py` module with unit tests; the VTU formulas are the part most likely to
   need a tweak per scheme.
3. `web/js/views.js` is a single 1,000-line file of pure render functions — split
   per screen when a second developer joins.
4. Add `tests/` with pytest against the API (token issue, child scoping, attendance
   upsert, mark caps) before Phase 3 begins.
