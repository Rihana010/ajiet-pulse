# Proposal — AJIET Pulse, a parent companion app for AJIET Mangaluru

**Prepared for:** Principal / HoD CSE / IQAC, A J Institute of Engineering and Technology
**Prepared by:** ______________________  **Date:** 29 December 2026
**Status:** working prototype available for review

---

## 1. The gap

Parents of AJIET students currently depend on phone calls to the class teacher,
WhatsApp forwards and the college website for three things: *is my child attending
classes, how are the internal marks, and what has the college announced.* Nobody
answers these quickly, and the class teacher answers them 30–40 times a day.

Private engineering colleges in coastal Karnataka have started solving this
(InPulse Parents App by InUnity, Mangaluru, ~1,000+ installs on Google Play).
AJIET does not have an equivalent yet.

## 2. The proposal

**AJIET Pulse** — a parent-facing mobile app + faculty panel, branded to AJIET,
built around VTU's actual academic rules.

| Parent sees | Faculty does |
| --- | --- |
| Attendance per subject, with the 85% requirement and recovery maths | Marks attendance in under a minute per class |
| CIE marks (Test 1, Test 2, Quiz, Assignment, lab record + lab test) | Enters CIE marks in a spreadsheet-style grid |
| Timetable — daily with live "now / next", and weekly | Publishes one notice, reaches every parent instantly |
| SEE timetable, SGPA/CGPA history | Writes a mentor note that lands in the parent's timeline |
| Mentor feedback, notices, fee dues, leave requests | Approves leave, sees students below 85% |

## 3. What already exists (not a slide deck)

A working prototype is ready for demonstration:

* Parent app with 17 screens — sign-in by OTP, attendance, academics, notices,
  mentor feedback, fees, leave requests, dark mode, installable on Android/iPhone
  as a PWA (no app store needed).
* Faculty panel with attendance marking, CIE entry, notice publishing, mentor
  notes, student search and leave approval.
* Real AJIET branding, CSE Sem 5-A and ISE Sem 3-B seeded with 54 students,
  VTU-style subjects, timetable and SEE schedule.
* Runs on a single small server with **no licensing cost** and no dependency on any
  third-party app vendor.

## 4. Why this shape

| Decision | Reason |
| --- | --- |
| PWA instead of a native APK | Zero download friction, instant updates, works on low-end phones, installs from a WhatsApp link. A Play Store package can be wrapped later in ~a day. |
| Own the data | No per-student vendor fee, no lock-in, ERP integration under college control. |
| Faculty-first data entry | The app is only credible if attendance is marked daily; the staff panel is designed for that (one class in under a minute). |
| VTU rules encoded | Parents see "attend 45 more classes to reach 85%", not a bare percentage. |

## 5. Cost & effort

| Item | Requirement | Indicative cost |
| --- | --- | --- |
| Hosting | 1 vCPU / 1 GB VPS, HTTPS | ₹500–800 / month |
| SMS OTP | ~2 OTPs per parent per month, MSG91/Karix | ₹0.15–0.25 per SMS (~₹300/month at 1,000 parents) |
| Development | Phases 2–3 (see roadmap) | in-house / intern project, 6–8 weeks |
| Play Store (optional) | one-time developer account | $25 |
| Recurring licences | none | ₹0 |

## 6. Rollout plan

1. **Week 1–2** — review this prototype; freeze the feature list; import one real
   section (CSE Sem 5-A) with real parent mobile numbers.
2. **Week 3–4** — pilot: 3 faculty mark attendance daily, 60 parents onboarded,
   feedback collected. Success = 70% of pilot parents active weekly.
3. **Week 5–8** — ERP/sheet sync, exam cell module, result publishing, audit log
   and DPDP consent, then department-wise rollout.

## 7. Risks and how they are handled

| Risk | Mitigation |
| --- | --- |
| Faculty do not mark attendance → app looks empty | HoD-level dashboard of "subjects not marked today"; marking takes < 60 s/class |
| Data privacy of minors | DPDP Act 2023 consent, minimum data, phone-number-only identity, audit log, retention policy |
| Vendor style lock-in | Open code, own server, standard SQLite/PostgreSQL, documented API |
| Wrong marks published | Preview + unpublish switch; every change audited with staff ID |
| Parents without smartphones / literacy | Kannada UI (Phase 4), SMS fallback for critical notices |

## 8. Ask

Approve a **two-week pilot** with CSE Sem 5-A: one section, 60 parents, three
faculty, no cost beyond a ₹800/month VPS. Deliverable at the end of the pilot is a
one-page report on adoption, data freshness, and the changes parents actually
asked for.

---

### Appendix — demo access

Open the prototype on any phone or laptop:

* Parent app — sign in with the demo number `9845012345`, OTP shown on screen
* Faculty panel — `AJ-FAC-124`, password `ajiet@123`
* Principal view — `AJ-FAC-101`, password `ajiet@123`
