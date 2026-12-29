# Feature map — AJIET Pulse vs InPulse Parents App

The InPulse Parents App (InUnity, Mangaluru) describes these capabilities on its
Play Store listing. Every one is implemented here, adapted to AJIET's VTU
affiliation.

| InPulse listing capability | AJIET Pulse | Where |
| --- | --- | --- |
| View your child's profile and academic information | Full profile: USN, branch, semester, section, batch, DOB, blood group, email, mobile, address, bus route, mentor, guardians, institute | More → Student profile |
| Check daily and weekly class timetables | Today's timeline with live **Now / Next** state + Mon–Sat week grid with labs merged into blocks, rooms and faculty names | Home, Academics → Timetable |
| Monitor subject-wise attendance | Overall ring + trend, per-subject % with theory/lab split, "can miss N more", recovery guidance, month calendar, week-on-week bars, day-by-day log | Attendance tab |
| Review CIE scores | Per subject: Test 1, Test 2, Quiz, Assignment, lab record + lab test, total /50, percentage, formula shown | Academics → CIE marks |
| Review assignments | Tracker with status (pending / submitted / graded), marks, due countdown and overdue flags | Academics → Assignments, Home card |
| Review laboratory marks | Lab CIE = Record 20 + Lab test 30, listed per lab subject | Academics → CIE marks |
| Review SEE grades | SEE timetable with date, session, room and countdown; SGPA/CGPA history per semester with backlog count | Academics → SEE, Results |
| Follow your child's academic journey and milestones | SGPA trend chart, CGPA, semester cards; alert feed for attendance, fees, exams and overdue work | Academics → Results, Home alerts |
| Read mentor feedback | Mentor timeline with tone (appreciation / attention / update), category, author and phone | More → Mentor feedback |
| Receive important school notifications and updates | Category-filtered notices (exam / academic / fee / event / circular), pinned items, unread badges, per-notice read state | Notices tab |

## What this build adds (not in the InPulse listing)

| Extra | Why it matters |
| --- | --- |
| **Staff panel** — mark attendance, enter CIE marks, publish notices, write mentor notes, approve leave | A parent app is only as good as its data source. This closes the loop without an ERP. |
| **VTU-aware rules** — 85% requirement, 75% condonation floor, "attend N classes to recover" | Parents immediately understand *consequence*, not just a percentage. |
| **Leave requests** with parent application → teacher decision → on-duty marking | Removes the paper slip and the phone call to the class teacher. |
| **Fee tracker** — instalments, receipts, outstanding, due countdown, NEFT details | The most frequent parent question, answered without a phone call. |
| **Multi-child accounts** with a header switcher | Common in Mangaluru families; InPulse requires separate logins. |
| **Installable PWA + offline cache** | Works on a ₹8,000 Android phone with patchy data; no Play Store review needed for updates. |
| **Dark mode, accessibility, safe-area handling, 360 px layout** | Usable one-handed at a bus stop. |
| **Zero-dependency backend** (Python stdlib + SQLite) | A college IT cell can run it on any Linux box in minutes. |

## Screen inventory

**Parent app (17 screens/states of view)**

1. Sign in (mobile number) · 2. OTP verify · 3. Home · 4. Attendance → Subjects ·
5. Attendance → Calendar · 6. Attendance → Trend · 7. Academics → CIE ·
8. Academics → Assignments · 9. Academics → Timetable · 10. Academics → SEE ·
11. Academics → Results · 12. Notices (filter + expand) · 13. More ·
14. Student profile · 15. Mentor feedback · 16. Fees · 17. Leave requests +
apply sheet · (plus Settings, About, child switcher, install sheet, offline state)

**Staff panel (7 screens)**

1. Staff sign in · 2. Overview · 3. Mark attendance · 4. CIE marks · 5. Notices ·
6. Mentor notes · 7. Students (search + detail) · 8. Leave requests

## Deliberately not built (yet)

| Missing | Reason / plan |
| --- | --- |
| Push notifications | Requires FCM + service-worker push + a device-token table. Phase 4. |
| Chat with the mentor | Feedback is intentionally one-way first; chat needs moderation policy. |
| Online fee payment | Needs a PG (Razorpay/ICICI) merchant account owned by the college trust. |
| Hostel / bus / library modules | Out of the InPulse scope; different data owners. |
| Kannada UI | Copy is English-only; strings are centralised enough to add i18n later. |
| Android APK / iOS app | The PWA covers both; `docs/DEPLOYMENT.md` shows the 30-minute TWA wrap for Play Store. |
