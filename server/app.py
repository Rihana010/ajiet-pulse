#!/usr/bin/env python3
"""
AJIET Pulse :: parent + faculty app API and static server.
Pure Python standard library (http.server + sqlite3) - no pip install needed.

    python3 server/app.py            # http://0.0.0.0:8000
    PORT=8080 python3 server/app.py

Demo credentials
    Parent  : 9845012345   OTP is shown on screen (DEMO_MODE)
    Parent 2: 9845098765
    Faculty : AJ-FAC-124 / ajiet@123      (attendance, CIE, feedback)
    Admin   : AJ-FAC-101 / ajiet@123      (everything)
"""
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import traceback
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlparse

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(BASE, "web")
DB_PATH = os.path.join(BASE, "data", "ajiet.db")
SCHEMA = os.path.join(BASE, "server", "schema.sql")
PORT = int(os.environ.get("PORT", "8000"))
DEMO_MODE = os.environ.get("DEMO_MODE", "1") == "1"
IST = timezone(timedelta(hours=5, minutes=30))

INSTITUTE = {
    "name": "A J Institute of Engineering and Technology",
    "short": "AJIET",
    "tagline": "Nurturing engineers of tomorrow",
    "address": "NH-66, Kottara Chowki, Mangaluru - 575 006, Karnataka",
    "phone": "+91 824 2455048",
    "email": "info@ajiet.edu.in",
    "website": "https://www.ajiet.edu.in",
    "affiliation": "Affiliated to VTU, Belagavi · Approved by AICTE, New Delhi · NBA accredited",
    "app_name": "AJIET Pulse",
}

PERIODS = [
    {"period": 1, "start": "08:45", "end": "09:40"},
    {"period": 2, "start": "09:40", "end": "10:35"},
    {"period": 3, "start": "10:50", "end": "11:45"},
    {"period": 4, "start": "11:45", "end": "12:40"},
    {"period": 5, "start": "13:20", "end": "14:15"},
    {"period": 6, "start": "14:15", "end": "15:10"},
    {"period": 7, "start": "15:25", "end": "16:20"},
]
DAY_NAMES = {0: "Monday", 1: "Tuesday", 2: "Wednesday", 3: "Thursday",
             4: "Friday", 5: "Saturday", 6: "Sunday"}
ATTENDANCE_THRESHOLD = 85.0     # VTU eligibility
CONDONATION_FLOOR = 75.0


# --------------------------------------------------------------------------- #
# db helpers
# --------------------------------------------------------------------------- #
def db():
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    return con


def rows(cur):
    return [dict(r) for r in cur.fetchall()]


def one(cur):
    r = cur.fetchone()
    return dict(r) if r else None


def today_ist() -> date:
    return datetime.now(IST).date()


def period_meta(period: int):
    for p in PERIODS:
        if p["period"] == period:
            return p
    return {"period": period, "start": "", "end": ""}


# --------------------------------------------------------------------------- #
# errors
# --------------------------------------------------------------------------- #
class ApiError(Exception):
    def __init__(self, status, message, code="error"):
        super().__init__(message)
        self.status = status
        self.message = message
        self.code = code


# --------------------------------------------------------------------------- #
# auth
# --------------------------------------------------------------------------- #
SESSION_DAYS = 30


def issue_token(con, role, user_id):
    token = secrets.token_urlsafe(24)
    now = datetime.now(IST)
    con.execute("INSERT INTO sessions VALUES (?,?,?,?,?)",
                (token, role, user_id, now.isoformat(),
                 (now + timedelta(days=SESSION_DAYS)).isoformat()))
    con.commit()
    return token


def current_user(con, handler):
    auth = handler.headers.get("Authorization") or ""
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else None
    if not token:
        raise ApiError(401, "Please sign in again.", "no_token")
    row = one(con.execute("SELECT * FROM sessions WHERE token = ?", (token,)))
    if not row:
        raise ApiError(401, "Session expired. Please sign in again.", "bad_token")
    if row["expires_on"] < datetime.now(IST).isoformat():
        con.execute("DELETE FROM sessions WHERE token = ?", (token,))
        con.commit()
        raise ApiError(401, "Session expired. Please sign in again.", "expired")
    if row["role"] == "parent":
        user = one(con.execute("SELECT * FROM parents WHERE id = ?", (row["user_id"],)))
    else:
        user = one(con.execute("SELECT * FROM staff WHERE id = ?", (row["user_id"],)))
    if not user:
        raise ApiError(401, "Account not found.", "no_user")
    user.pop("password", None)
    user["role"] = row["role"]
    user["token"] = token
    return user


def require_role(user, *roles):
    if user["role"] not in roles:
        raise ApiError(403, "You do not have access to this.", "forbidden")


def child_scope(con, user, student_id):
    """Return the student row, verifying the signed-in user may see it."""
    st = one(con.execute("SELECT * FROM students WHERE id = ?", (student_id,)))
    if not st:
        raise ApiError(404, "Student not found.", "not_found")
    if user["role"] == "parent":
        link = one(con.execute(
            "SELECT 1 FROM parent_student WHERE parent_id = ? AND student_id = ?",
            (user["id"], student_id)))
        if not link:
            raise ApiError(403, "This student is not linked to your account.", "forbidden")
    return st


# --------------------------------------------------------------------------- #
# calculations
# --------------------------------------------------------------------------- #
def attendance_summary(con, student_id, since=None):
    q = """SELECT s.id, s.code, s.name, s.short, s.kind, s.credits,
                  COUNT(a.id) AS sessions,
                  SUM(CASE WHEN a.status IN ('present','late','od') THEN 1 ELSE 0 END) AS attended,
                  SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent
           FROM subjects s
           JOIN attendance a ON a.subject_id = s.id AND a.student_id = ?
           WHERE 1 = 1 {extra}
           GROUP BY s.id
           ORDER BY CASE s.kind WHEN 'theory' THEN 0 WHEN 'lab' THEN 1 ELSE 2 END, s.code"""
    extra = ""
    params = [student_id]
    if since:
        extra += " AND a.date >= ?"
        params.append(since)
    out = []
    for r in con.execute(q.format(extra=extra), params):
        r = dict(r)
        r["sessions"] = r["sessions"] or 0
        r["attended"] = r["attended"] or 0
        r["absent"] = r["absent"] or 0
        r["percent"] = round(100.0 * r["attended"] / r["sessions"], 1) if r["sessions"] else None
        r["status"] = ("good" if r["percent"] is None or r["percent"] >= ATTENDANCE_THRESHOLD
                       else "condonation" if r["percent"] >= CONDONATION_FLOOR else "shortage")
        r["can_miss"] = max(0, int((r["attended"] - ATTENDANCE_THRESHOLD / 100 * r["sessions"])
                                   / (ATTENDANCE_THRESHOLD / 100)))
        if r["percent"] is not None and r["percent"] < ATTENDANCE_THRESHOLD:
            need = 0
            attended, total = r["attended"], r["sessions"]
            while 100.0 * attended / total < ATTENDANCE_THRESHOLD:
                attended += 1
                total += 1
                need += 1
            r["need_to_recover"] = need
        out.append(r)
    return out


def overall_attendance(subjects):
    sessions = sum(s["sessions"] for s in subjects)
    attended = sum(s["attended"] for s in subjects)
    pct = round(100.0 * attended / sessions, 1) if sessions else None
    return {"sessions": sessions, "attended": attended, "absent": sessions - attended,
            "percent": pct,
            "status": ("good" if pct is None or pct >= ATTENDANCE_THRESHOLD
                       else "condonation" if pct >= CONDONATION_FLOOR else "shortage")}


def cie_for_subject(con, student_id, subject_id):
    marks = rows(con.execute(
        "SELECT name, kind, max_marks, marks, weight, on_date FROM assessments"
        " WHERE student_id = ? AND subject_id = ? ORDER BY id", (student_id, subject_id)))
    if not marks:
        return None
    by_name = {m["name"]: m for m in marks}
    if any(m["kind"] == "lab" for m in marks):
        rec = by_name.get("Record & Observation")
        test = by_name.get("Lab Test")
        total = (rec["marks"] if rec and rec["marks"] is not None else 0) + \
                (test["marks"] if test and test["marks"] is not None else 0)
        return {"components": marks, "total": round(total, 1), "max": 50,
                "percent": round(100.0 * total / 50, 1),
                "formula": "Record 20 + Lab test 30"}
    t1 = by_name.get("Test 1", {}).get("marks") or 0
    t2 = by_name.get("Test 2", {}).get("marks") or 0
    quiz = by_name.get("Quiz", {}).get("marks") or 0
    asgn = by_name.get("Assignment", {}).get("marks") or 0
    tests = (t1 + t2) / 2 / 25 * 30
    total = tests + quiz + asgn
    return {"components": marks, "total": round(total, 1), "max": 50,
            "percent": round(100.0 * total / 50, 1),
            "formula": "(Test 1 + Test 2) / 2 ÷ 25 × 30 + Quiz 10 + Assignment 10",
            "tests_scaled": round(tests, 1)}


def timetable_for(con, branch_id, semester, section, day, on_date=None):
    out = []
    today = on_date or today_ist()
    now_min = None
    if today == today_ist():
        n = datetime.now(IST)
        now_min = n.hour * 60 + n.minute

    def to_min(hhmm):
        h, m = hhmm.split(":")
        return int(h) * 60 + int(m)

    for r in con.execute(
        """SELECT t.period, t.room, t.label, s.id AS subject_id, s.code, s.name,
                  s.short, s.kind, st.name AS faculty, st.designation
           FROM timetable t
           LEFT JOIN subjects s ON s.id = t.subject_id
           LEFT JOIN staff st ON st.id = s.faculty_id
           WHERE t.branch_id = ? AND t.semester = ? AND t.section = ? AND t.day = ?
           ORDER BY t.period""", (branch_id, semester, section, day)):
        r = dict(r)
        pm = period_meta(r["period"])
        r["start"], r["end"] = pm["start"], pm["end"]
        state = "upcoming"
        if now_min is not None and pm["start"]:
            if now_min >= to_min(pm["end"]):
                state = "done"
            elif to_min(pm["start"]) <= now_min < to_min(pm["end"]):
                state = "ongoing"
        r["state"] = state
        out.append(r)
    # merge consecutive periods of the same lab into one block
    merged = []
    for r in out:
        prev = merged[-1] if merged else None
        if (prev and r["subject_id"] and prev["subject_id"] == r["subject_id"]
                and r["kind"] == "lab"):
            prev["end"] = r["end"]
            prev["periods"].append(r["period"])
            continue
        r["periods"] = [r["period"]]
        merged.append(r)
    out = merged
    if now_min is not None:
        for r in out:
            start, end = to_min(r["start"]), to_min(r["end"])
            r["state"] = ("done" if now_min >= end else
                          "ongoing" if start <= now_min < end else "upcoming")
    # flag the next upcoming class
    nxt = next((r for r in out if r["state"] == "upcoming"), None)
    for r in out:
        r["is_next"] = bool(nxt and r is nxt)
    return out


def exam_schedule(con, branch_id, semester):
    out = rows(con.execute(
        """SELECT e.exam_date, e.session, e.room, s.code, s.name, s.short, s.kind
           FROM exams e JOIN subjects s ON s.id = e.subject_id
           WHERE e.branch_id = ? AND e.semester = ? ORDER BY e.exam_date""",
        (branch_id, semester)))
    t = today_ist()
    for e in out:
        ed = date.fromisoformat(e["exam_date"])
        e["days_left"] = (ed - t).days
        e["weekday"] = DAY_NAMES[ed.weekday()]
    return out


# --------------------------------------------------------------------------- #
# handlers :: meta + auth
# --------------------------------------------------------------------------- #
def h_meta(con, h, q, user, body):
    return {
        "institute": INSTITUTE,
        "periods": PERIODS,
        "threshold": {"required": ATTENDANCE_THRESHOLD, "condonation_floor": CONDONATION_FLOOR},
        "demo_mode": DEMO_MODE,
        "server_date": today_ist().isoformat(),
        "demo_logins": {
            "parent": "9845012345",
            "parent2": "9845098765",
            "faculty": "AJ-FAC-124",
            "admin": "AJ-FAC-101",
            "staff_password": "ajiet@123",
        },
    }


def h_send_otp(con, h, q, user, body):
    phone = re.sub(r"\D", "", str(body.get("phone") or ""))
    if len(phone) > 10:
        phone = phone[-10:]
    if not re.fullmatch(r"[6-9]\d{9}", phone or ""):
        raise ApiError(400, "Enter a valid 10-digit mobile number.", "bad_phone")
    parent = one(con.execute("SELECT * FROM parents WHERE phone = ?", (phone,)))
    if not parent:
        # do not leak which numbers exist
        return {"sent": True, "demo_otp": None,
                "message": "If this number is registered with AJIET, an OTP has been sent."}
    code = f"{secrets.randbelow(1000000):06d}"
    con.execute("INSERT OR REPLACE INTO otp_codes (phone, code, created_on, attempts)"
                " VALUES (?,?,?,0)", (phone, code, datetime.now(IST).isoformat()))
    con.commit()
    first = parent["name"].split()[0]
    return {"sent": True, "demo_otp": code if DEMO_MODE else None,
            "masked_phone": f"••••• {phone[-4:]}",
            "name": first,
            "masked_name": f"{parent['name'][0]}. {parent['name'].split()[-1]}",
            "message": f"OTP sent to the mobile number registered for {first}."}


def h_verify_otp(con, h, q, user, body):
    phone = re.sub(r"\D", "", str(body.get("phone") or ""))[-10:]
    code = re.sub(r"\D", "", str(body.get("code") or ""))
    parent = one(con.execute("SELECT * FROM parents WHERE phone = ?", (phone,)))
    if not parent:
        raise ApiError(400, "This number is not registered. Contact the college office.", "unknown")
    rec = one(con.execute("SELECT * FROM otp_codes WHERE phone = ?", (phone,)))
    if not rec:
        raise ApiError(400, "Request an OTP first.", "no_otp")
    if rec["attempts"] >= 5:
        raise ApiError(429, "Too many attempts. Request a fresh OTP.", "locked")
    if code != rec["code"]:
        con.execute("UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ?", (phone,))
        con.commit()
        raise ApiError(400, "That OTP is not correct.", "bad_otp")
    con.execute("DELETE FROM otp_codes WHERE phone = ?", (phone,))
    con.commit()
    token = issue_token(con, "parent", parent["id"])
    return {"token": token, "role": "parent",
            "name": parent["name"], "relation": parent["relation"],
            "children": children_of(con, parent["id"])}


def children_of(con, parent_id):
    return rows(con.execute(
        """SELECT st.id, st.usn, st.name, st.semester, st.section, b.short AS branch,
                  b.name AS branch_name
           FROM students st
           JOIN parent_student ps ON ps.student_id = st.id
           JOIN branches b ON b.id = st.branch_id
           WHERE ps.parent_id = ? ORDER BY st.name""", (parent_id,)))


def h_staff_login(con, h, q, user, body):
    code = (body.get("staff_code") or "").strip().upper()
    pwd = body.get("password") or ""
    st = one(con.execute("SELECT * FROM staff WHERE UPPER(staff_code) = ? OR UPPER(email) = ?",
                         (code, code)))
    if not st or st["password"] != pwd:
        raise ApiError(401, "Invalid staff ID or password.", "bad_login")
    token = issue_token(con, "staff", st["id"])
    return {"token": token, "role": st["role"],
            "name": st["name"], "designation": st["designation"], "dept": st["dept"],
            "staff_code": st["staff_code"]}


def h_me(con, h, q, user, body):
    out = {"id": user["id"], "name": user["name"], "role": user["role"]}
    if user["role"] == "parent":
        out["relation"] = user.get("relation")
        out["phone"] = user["phone"]
        out["email"] = user.get("email")
        out["children"] = children_of(con, user["id"])
    else:
        out["designation"] = user["designation"]
        out["dept"] = user["dept"]
        out["staff_code"] = user["staff_code"]
    return out


def h_logout(con, h, q, user, body):
    con.execute("DELETE FROM sessions WHERE token = ?", (user["token"],))
    con.commit()
    return {"ok": True}


# --------------------------------------------------------------------------- #
# handlers :: parent data
# --------------------------------------------------------------------------- #
def student_card(st):
    con_hint = {k: st[k] for k in ("id", "usn", "name", "semester", "section")}
    return con_hint


def h_dashboard(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    br = one(con.execute("SELECT * FROM branches WHERE id = ?", (st["branch_id"],)))
    mentor = one(con.execute("SELECT * FROM staff WHERE id = ?", (st["mentor_id"],)))
    subjects = attendance_summary(con, st["id"])
    overall = overall_attendance(subjects)

    # recent attendance movement: last 14 days vs the period before that
    t = today_ist()
    cutoff = (t - timedelta(days=14)).isoformat()
    recent = overall_attendance(attendance_summary(con, st["id"], since=cutoff))
    before_rows = rows(con.execute(
        """SELECT COUNT(*) n, SUM(CASE WHEN status IN ('present','late','od') THEN 1 ELSE 0 END) p
           FROM attendance WHERE student_id = ? AND date < ?""", (st["id"], cutoff)))
    before_pct = (round(100.0 * (before_rows[0]["p"] or 0) / before_rows[0]["n"], 1)
                  if before_rows[0]["n"] else None)
    trend = (round(recent["percent"] - before_pct, 1)
             if recent["percent"] is not None and before_pct is not None else None)

    # CIE
    cie_rows = []
    for s in subjects:
        c = cie_for_subject(con, st["id"], s["id"])
        if c:
            cie_rows.append({"subject": s["name"], "short": s["short"], **c})
    cie_avg = round(sum(c["percent"] for c in cie_rows) / len(cie_rows), 1) if cie_rows else None

    # today
    t = today_ist()
    today_tt = []
    if t.weekday() != 6:
        today_tt = timetable_for(con, st["branch_id"], st["semester"], st["section"],
                                 t.weekday() + 1, t)
        # attach today's attendance status for classes already held
        for c in today_tt:
            if c["subject_id"]:
                a = one(con.execute(
                    "SELECT status FROM attendance WHERE student_id = ? AND subject_id = ?"
                    " AND date = ? ORDER BY period LIMIT 1",
                    (st["id"], c["subject_id"], t.isoformat())))
                c["my_status"] = a["status"] if a else None

    # assignments
    pending = rows(con.execute(
        """SELECT a.id, a.title, a.due_date, a.max_marks, s.short, s.name AS subject,
                  COALESCE(sub.status,'pending') AS status, sub.marks
           FROM assignments a
           JOIN subjects s ON s.id = a.subject_id
           LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
           WHERE a.branch_id = ? AND a.semester = ? AND a.section = ?
           ORDER BY a.due_date""", (st["id"], st["branch_id"], st["semester"], st["section"])))
    for p in pending:
        p["days_left"] = (date.fromisoformat(p["due_date"]) - t).days

    notices = notices_for(con, user, st, limit=4)
    unread = sum(1 for n in notices if not n["read"])

    fees_rows = rows(con.execute("SELECT * FROM fees WHERE student_id = ?", (st["id"],)))
    due = sum(f["total"] - f["paid"] for f in fees_rows)
    next_fee = None
    for f in sorted(fees_rows, key=lambda r: r["due_date"]):
        if f["total"] > f["paid"]:
            next_fee = {"particulars": f["particulars"], "amount": f["total"] - f["paid"],
                        "due_date": f["due_date"],
                        "days_left": (date.fromisoformat(f["due_date"]) - t).days}
            break

    exams = exam_schedule(con, st["branch_id"], st["semester"])
    next_exam = exams[0] if exams else None

    # alerts, ordered by importance
    alerts = []
    for s in subjects:
        if s["status"] != "good":
            if s["status"] == "shortage":
                detail = (f"Below even the {int(CONDONATION_FLOOR)}% condonation floor. "
                          f"Meet the mentor and HoD immediately.")
            else:
                need = s.get("need_to_recover")
                detail = (f"Below the {int(ATTENDANCE_THRESHOLD)}% VTU requirement. "
                          + (f"Attend {need} more classes to recover."
                             if need and need <= 20 else
                             "Condonation possible with a medical certificate."))
            alerts.append({
                "tone": "danger" if s["status"] == "shortage" else "warn",
                "icon": "alert",
                "title": f"{s['short']} attendance {s['percent']}%",
                "detail": detail,
                "target": "attendance",
            })
    if next_fee and next_fee["days_left"] <= 20:
        alerts.append({"tone": "warn", "icon": "rupee",
                       "title": f"₹{int(next_fee['amount']):,} fee due",
                       "detail": f"{next_fee['particulars']} · due "
                                 f"{fmt_date(next_fee['due_date'])}",
                       "target": "fees"})
    overdue = [p for p in pending if p["status"] == "pending" and p["days_left"] < 0]
    if overdue:
        alerts.append({"tone": "danger", "icon": "book",
                       "title": f"{len(overdue)} assignment{'s' if len(overdue) > 1 else ''} overdue",
                       "detail": ", ".join(p["short"] for p in overdue),
                       "target": "assignments"})
    if next_exam and next_exam["days_left"] >= 0:
        alerts.append({"tone": "info", "icon": "calendar",
                       "title": f"SEE begins in {next_exam['days_left']} days",
                       "detail": f"{next_exam['short']} · {fmt_date(next_exam['exam_date'])} · "
                                 f"{next_exam['room']}",
                       "target": "academics"})

    # week strip (Mon..Sat) attendance of this week
    week = []
    monday = t - timedelta(days=t.weekday())
    for i in range(6):
        day = monday + timedelta(days=i)
        agg = one(con.execute(
            """SELECT COUNT(*) n, SUM(CASE WHEN status IN ('present','late','od') THEN 1 ELSE 0 END) p
               FROM attendance WHERE student_id = ? AND date = ?""",
            (st["id"], day.isoformat())))
        week.append({"date": day.isoformat(), "weekday": DAY_NAMES[day.weekday()][:3],
                     "sessions": agg["n"] or 0, "present": agg["p"] or 0,
                     "is_today": day == t, "is_future": day > t})

    return {
        "student": {
            "id": st["id"], "name": st["name"], "usn": st["usn"],
            "semester": st["semester"], "section": st["section"],
            "branch": br["short"], "branch_name": br["name"],
            "initials": "".join(p[0] for p in st["name"].split()[:2]).upper(),
            "admission_year": st["admission_year"],
            "hostelite": bool(st["hostelite"]), "bus_route": st["bus_route"],
        },
        "parent": {"name": user["name"], "relation": user.get("relation")},
        "attendance": {**overall, "subjects": subjects, "trend": trend,
                       "shortage_count": sum(1 for s in subjects if s["status"] != "good")},
        "cie": {"average_percent": cie_avg, "subjects": cie_rows},
        "today": {"date": t.isoformat(), "weekday": DAY_NAMES[t.weekday()],
                  "classes": [c for c in today_tt],
                  "class_count": sum(1 for c in today_tt if c["subject_id"])},
        "assignments": {"pending": sum(1 for p in pending if p["status"] == "pending"),
                        "items": pending[:4]},
        "notices": notices, "unread_notices": unread,
        "fees": {"due": due, "next": next_fee},
        "exams": exams, "next_exam": next_exam,
        "mentor": {"name": mentor["name"], "designation": mentor["designation"],
                   "dept": mentor["dept"], "phone": mentor["phone"],
                   "email": mentor["email"]},
        "alerts": alerts,
        "week": week,
    }


def fmt_date(iso):
    try:
        dd = date.fromisoformat(iso)
    except Exception:
        return iso
    return f"{dd.day:02d} {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][dd.month-1]} {dd.year}"


def h_attendance(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    days = int(q.get("days", ["42"])[0])
    since = (today_ist() - timedelta(days=days)).isoformat()
    subjects = attendance_summary(con, st["id"])
    overall = overall_attendance(subjects)

    daily = rows(con.execute(
        """SELECT date, COUNT(*) sessions,
                  SUM(CASE WHEN status IN ('present','late','od') THEN 1 ELSE 0 END) present,
                  GROUP_CONCAT(DISTINCT status) statuses
           FROM attendance WHERE student_id = ? AND date >= ?
           GROUP BY date ORDER BY date DESC""", (st["id"], since)))

    # per-day detail for the last 7 calendar days that had classes
    recent = []
    for row in daily[:7]:
        detail = rows(con.execute(
            """SELECT s.short, s.code, a.status, a.period
               FROM attendance a JOIN subjects s ON s.id = a.subject_id
               WHERE a.student_id = ? AND a.date = ? ORDER BY a.period""",
            (st["id"], row["date"])))
        dd = date.fromisoformat(row["date"])
        recent.append({"date": row["date"], "weekday": DAY_NAMES[dd.weekday()],
                       "present": row["present"], "sessions": row["sessions"],
                       "items": detail})

    # 6-week trend
    trend = []
    for w in range(5, -1, -1):
        start = today_ist() - timedelta(days=today_ist().weekday() + 7 * w)
        end = start + timedelta(days=5)
        agg = one(con.execute(
            """SELECT COUNT(*) n, SUM(CASE WHEN status IN ('present','late','od') THEN 1 ELSE 0 END) p
               FROM attendance WHERE student_id = ? AND date BETWEEN ? AND ?""",
            (st["id"], start.isoformat(), end.isoformat())))
        trend.append({"label": f"{start.day} {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][start.month-1]}",
                      "sessions": agg["n"] or 0, "present": agg["p"] or 0,
                      "percent": round(100.0 * (agg["p"] or 0) / agg["n"], 1) if agg["n"] else None})

    return {"overall": overall, "subjects": subjects, "recent": recent,
            "trend": trend, "calendar": daily,
            "calendar_horizon_days": days,
            "threshold": {"required": ATTENDANCE_THRESHOLD,
                          "condonation_floor": CONDONATION_FLOOR}}


def h_academics(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    subjects = attendance_summary(con, st["id"])
    cie = []
    for s in subjects:
        c = cie_for_subject(con, st["id"], s["id"])
        if c:
            cie.append({"subject_id": s["id"], "code": s["code"], "name": s["name"],
                        "short": s["short"], "kind": s["kind"], "credits": s["credits"],
                        **c})
    results = rows(con.execute(
        "SELECT semester, credits, sgpa, cgpa, backlogs, published_on FROM results"
        " WHERE student_id = ? ORDER BY semester", (st["id"],)))
    total_cie = sum(c["total"] for c in cie)
    max_cie = sum(c["max"] for c in cie)
    assignments = rows(con.execute(
        """SELECT a.id, a.title, a.detail, a.due_date, a.given_on, a.max_marks,
                  s.short, s.name AS subject, s.code,
                  COALESCE(sub.status,'pending') AS status, sub.marks, sub.submitted_on
           FROM assignments a
           JOIN subjects s ON s.id = a.subject_id
           LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
           WHERE a.branch_id = ? AND a.semester = ? AND a.section = ?
           ORDER BY date(a.due_date) DESC""",
        (st["id"], st["branch_id"], st["semester"], st["section"])))
    t = today_ist()
    for a in assignments:
        a["days_left"] = (date.fromisoformat(a["due_date"]) - t).days
        a["due_label"] = fmt_date(a["due_date"])
    return {
        "cie": cie,
        "cie_total": round(total_cie, 1), "cie_max": max_cie,
        "cie_percent": round(100.0 * total_cie / max_cie, 1) if max_cie else None,
        "results": results,
        "latest_result": results[-1] if results else None,
        "exams": exam_schedule(con, st["branch_id"], st["semester"]),
        "assignments": assignments,
        "scheme": f"VTU {2022} scheme",
        "cie_formula": "(avg of Test 1 & Test 2 ÷ 25 × 30) + Quiz 10 + Assignment 10 = CIE / 50",
    }


def h_timetable(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    out = {}
    for day in range(1, 7):
        out[day] = timetable_for(con, st["branch_id"], st["semester"], st["section"],
                                 day, None)
    t = today_ist()
    return {"days": out, "day_names": DAY_NAMES,
            "today": t.weekday() + 1 if t.weekday() != 6 else None,
            "sat_note": "Saturdays: only 1st and 3rd Saturdays are working days.",
            "periods": PERIODS}


def h_assignments(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    data = h_academics(con, h, q, user, body, sid)
    return {"items": data["assignments"]}


def notices_for(con, user, st, limit=None, category=None):
    q = """SELECT n.*, st.name AS published_by_name,
                  (SELECT COUNT(*) FROM notice_reads r WHERE r.notice_id = n.id
                     AND r.parent_id = ?) AS read_count
           FROM notices n LEFT JOIN staff st ON st.id = n.published_by
           WHERE (n.audience_branch IS NULL OR n.audience_branch = ?)
             AND (n.audience_sem IS NULL OR n.audience_sem = ?)"""
    params = [user["id"] if user["role"] == "parent" else -1,
              st["branch_id"], st["semester"]]
    if category and category != "all":
        q += " AND n.category = ?"
        params.append(category)
    q += " ORDER BY n.pinned DESC, date(n.published_on) DESC, n.id DESC"
    if limit:
        q += f" LIMIT {int(limit)}"
    out = []
    for n in con.execute(q, params):
        n = dict(n)
        n["read"] = n.pop("read_count") > 0
        n["date_label"] = fmt_date(n["published_on"])
        n["age_days"] = (today_ist() - date.fromisoformat(n["published_on"])).days
        out.append(n)
    return out


def h_notices(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    items = notices_for(con, user, st, category=q.get("category", ["all"])[0])
    return {"items": items, "unread": sum(1 for n in items if not n["read"]),
            "categories": ["all", "exam", "academic", "fee", "event", "circular"]}


def h_notice_read(con, h, q, user, body, notice_id):
    require_role(user, "parent")
    con.execute("INSERT OR IGNORE INTO notice_reads VALUES (?,?,?)",
                (notice_id, user["id"], today_ist().isoformat()))
    con.commit()
    return {"ok": True}


def h_feedback(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    items = rows(con.execute(
        """SELECT f.id, f.on_date, f.tone, f.message, f.category,
                  s.name AS staff_name, s.designation, s.dept, s.phone, s.email
           FROM feedback f JOIN staff s ON s.id = f.staff_id
           WHERE f.student_id = ? ORDER BY date(f.on_date) DESC""", (st["id"],)))
    for i in items:
        i["date_label"] = fmt_date(i["on_date"])
        i["age_days"] = (today_ist() - date.fromisoformat(i["on_date"])).days
    mentor = one(con.execute("SELECT * FROM staff WHERE id = ?", (st["mentor_id"],)))
    return {"items": items,
            "mentor": {"name": mentor["name"], "designation": mentor["designation"],
                       "dept": mentor["dept"], "phone": mentor["phone"],
                       "email": mentor["email"]}}


def h_fees(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    items = rows(con.execute(
        "SELECT * FROM fees WHERE student_id = ? ORDER BY (total - paid) <= 0, due_date",
        (st["id"],)))
    t = today_ist()
    for f in items:
        f["balance"] = f["total"] - f["paid"]
        f["due_label"] = fmt_date(f["due_date"])
        f["days_left"] = (date.fromisoformat(f["due_date"]) - t).days
        f["state"] = "paid" if f["balance"] <= 0 else ("overdue" if f["days_left"] < 0 else "due")
    total = sum(f["total"] for f in items)
    paid = sum(f["paid"] for f in items)
    return {"items": items, "total": total, "paid": paid, "due": total - paid,
            "note": "Payments at the accounts counter or by NEFT to CANARA BANK, "
                    "A/c: PRINCIPAL A J INST OF ENGG AND TECH, IFSC: CNRB0010296."}


def h_profile(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    br = one(con.execute("SELECT * FROM branches WHERE id = ?", (st["branch_id"],)))
    mentor = one(con.execute("SELECT * FROM staff WHERE id = ?", (st["mentor_id"],)))
    sem = st["semester"]
    y = st["admission_year"]
    parents = rows(con.execute(
        """SELECT p.name, p.phone, p.email, p.relation FROM parents p
           JOIN parent_student ps ON ps.parent_id = p.id WHERE ps.student_id = ?""",
        (st["id"],)))
    return {
        "student": {**{k: st[k] for k in
                       ("usn", "name", "semester", "section", "dob", "blood_group",
                        "email", "phone", "address", "admission_year", "hostelite",
                        "bus_route")},
                    "branch": br["short"], "branch_name": br["name"], "hod": br["hod"],
                    "initials": "".join(p[0] for p in st["name"].split()[:2]).upper(),
                    "batch": f"{y}-{y + 4}",
                    "academic_year": f"{today_ist().year}-{str(today_ist().year + 1)[2:]}"
                    if today_ist().month >= 7 else
                    f"{today_ist().year - 1}-{str(today_ist().year)[2:]}",
                    },
        "mentor": {"name": mentor["name"], "designation": mentor["designation"],
                   "dept": mentor["dept"], "phone": mentor["phone"],
                   "email": mentor["email"]},
        "parents": parents,
        "institute": INSTITUTE,
    }


def h_leaves(con, h, q, user, body, sid):
    st = child_scope(con, user, sid)
    if h.command == "GET":
        items = rows(con.execute(
            """SELECT l.*, s.name AS decided_by_name FROM leaves l
               LEFT JOIN staff s ON s.id = l.decided_by
               WHERE l.student_id = ? ORDER BY date(l.applied_on) DESC""", (st["id"],)))
        for i in items:
            i["from_label"] = fmt_date(i["from_date"])
            i["to_label"] = fmt_date(i["to_date"])
        return {"items": items}
    # POST -> apply
    require_role(user, "parent")
    try:
        f = date.fromisoformat((body.get("from_date") or "").strip())
        to = date.fromisoformat((body.get("to_date") or "").strip())
    except Exception:
        raise ApiError(400, "Choose valid dates.", "bad_dates")
    if to < f:
        raise ApiError(400, "The end date cannot be before the start date.", "bad_range")
    reason = (body.get("reason") or "").strip()
    if len(reason) < 8:
        raise ApiError(400, "Please describe the reason (at least 8 characters).", "bad_reason")
    con.execute("""INSERT INTO leaves (student_id, from_date, to_date, reason, status, applied_on)
                   VALUES (?,?,?,?, 'pending', ?)""",
                (st["id"], f.isoformat(), to.isoformat(), reason, today_ist().isoformat()))
    con.commit()
    return {"ok": True, "message": "Leave request sent to the class teacher."}


# --------------------------------------------------------------------------- #
# handlers :: staff
# --------------------------------------------------------------------------- #
def staff_classes(con, staff_id, is_admin):
    q = """SELECT s.id AS subject_id, s.code, s.name, s.short, s.kind, s.semester,
                  b.short AS branch, b.name AS branch_name, b.id AS branch_id,
                  st.name AS faculty
           FROM subjects s
           JOIN branches b ON b.id = s.branch_id
           LEFT JOIN staff st ON st.id = s.faculty_id
           WHERE 1=1 """
    params = []
    if not is_admin:
        q += " AND s.faculty_id = ?"
        params.append(staff_id)
    q += " ORDER BY s.semester, s.code"
    out = rows(con.execute(q, params))
    for c in out:
        roster = one(con.execute(
            "SELECT COUNT(*) n FROM students WHERE branch_id = ? AND semester = ? AND section = ?",
            (c["branch_id"], c["semester"], "A")))
        c["section"] = "A" if c["branch"] == "CSE" else "B"
        roster = one(con.execute(
            "SELECT COUNT(*) n FROM students WHERE branch_id = ? AND semester = ? AND section = ?",
            (c["branch_id"], c["semester"], c["section"])))
        c["strength"] = roster["n"]
    return out


def h_staff_overview(con, h, q, user, body):
    require_role(user, "staff")
    classes = staff_classes(con, user["id"], user["role"] == "admin")
    t = today_ist()
    marked_today = one(con.execute(
        "SELECT COUNT(DISTINCT subject_id) n FROM attendance WHERE date = ?", (t.isoformat(),)))
    notices = rows(con.execute(
        "SELECT id, title, category, published_on FROM notices ORDER BY id DESC LIMIT 5"))
    for n in notices:
        n["date_label"] = fmt_date(n["published_on"])
    pending_leaves = one(con.execute("SELECT COUNT(*) n FROM leaves WHERE status = 'pending'"))
    low = rows(con.execute(
        """SELECT st.name, st.usn, s.short, COUNT(*) n,
                  SUM(CASE WHEN a.status IN ('present','late','od') THEN 1 ELSE 0 END) p
           FROM attendance a
           JOIN students st ON st.id = a.student_id
           JOIN subjects s ON s.id = a.subject_id
           GROUP BY a.student_id, a.subject_id
           HAVING 100.0 * p / n < ? ORDER BY 100.0 * p / n LIMIT 8""", (ATTENDANCE_THRESHOLD,)))
    for r in low:
        r["percent"] = round(100.0 * r["p"] / r["n"], 1)
    return {"classes": classes, "marked_subjects_today": marked_today["n"],
            "notices": notices, "pending_leaves": pending_leaves["n"],
            "shortage_students": low, "today": t.isoformat(),
            "weekday": DAY_NAMES[t.weekday()]}


def h_staff_roster(con, h, q, user, body):
    require_role(user, "staff")
    subject_id = int(q.get("subject_id", ["0"])[0])
    on = q.get("date", [today_ist().isoformat()])[0]
    period = int(q.get("period", ["1"])[0])
    subj = one(con.execute(
        """SELECT s.*, b.short AS branch, b.id AS branch_id FROM subjects s
           JOIN branches b ON b.id = s.branch_id WHERE s.id = ?""", (subject_id,)))
    if not subj:
        raise ApiError(404, "Subject not found.", "not_found")
    section = "A" if subj["branch"] == "CSE" else "B"
    students = rows(con.execute(
        """SELECT id, usn, name FROM students
           WHERE branch_id = ? AND semester = ? AND section = ? ORDER BY usn""",
        (subj["branch_id"], subj["semester"], section)))
    existing = {r["student_id"]: r["status"] for r in con.execute(
        "SELECT student_id, status FROM attendance WHERE subject_id = ? AND date = ? AND period = ?",
        (subject_id, on, period))}
    prev = one(con.execute(
        "SELECT date FROM attendance WHERE subject_id = ? AND date < ? ORDER BY date DESC LIMIT 1",
        (subject_id, on)))
    for s in students:
        s["status"] = existing.get(s["id"])
    return {"subject": {k: subj[k] for k in ("id", "code", "name", "short", "semester", "kind")},
            "branch": subj["branch"], "section": section, "date": on, "period": period,
            "students": students, "already_marked": bool(existing),
            "last_marked_date": prev["date"] if prev else None,
            "periods": PERIODS}


def h_staff_mark_attendance(con, h, q, user, body):
    require_role(user, "staff")
    subject_id = int(body.get("subject_id") or 0)
    on = (body.get("date") or today_ist().isoformat())
    period = int(body.get("period") or 1)
    records = body.get("records") or []
    if not subject_id or not records:
        raise ApiError(400, "Nothing to save.", "empty")
    valid = {"present", "absent", "late", "od"}
    saved = 0
    for r in records:
        if r.get("status") not in valid:
            continue
        con.execute(
            """INSERT INTO attendance (student_id, subject_id, date, period, status, marked_by)
               VALUES (?,?,?,?,?,?)
               ON CONFLICT(student_id, subject_id, date, period)
               DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by""",
            (int(r["student_id"]), subject_id, on, period, r["status"], user["id"]))
        saved += 1
    con.commit()
    return {"ok": True, "saved": saved,
            "message": f"Attendance saved for {saved} student{'s' if saved != 1 else ''}."}


def h_staff_cie(con, h, q, user, body):
    require_role(user, "staff")
    if h.command == "GET":
        subject_id = int(q.get("subject_id", ["0"])[0])
        subj = one(con.execute("SELECT * FROM subjects WHERE id = ?", (subject_id,)))
        if not subj:
            raise ApiError(404, "Subject not found.", "not_found")
        section = "A" if subj["branch_id"] == 2 else "B"
        students = rows(con.execute(
            """SELECT id, usn, name FROM students WHERE branch_id = ? AND semester = ?
               AND section = ? ORDER BY usn""",
            (subj["branch_id"], subj["semester"], section)))
        comps = rows(con.execute(
            """SELECT DISTINCT name, max_marks, kind FROM assessments
               WHERE subject_id = ? ORDER BY id""", (subject_id,)))
        for s in students:
            marks = {}
            for row in con.execute(
                    """SELECT name, marks FROM assessments WHERE subject_id = ?
                       AND student_id = ?""", (subject_id, s["id"])):
                marks[row["name"]] = row["marks"]
            s["marks"] = marks
            cie = cie_for_subject(con, s["id"], subject_id)
            s["cie_total"] = round(cie["total"], 1) if cie else 0
        return {"subject": {"id": subj["id"], "code": subj["code"], "name": subj["name"]},
                "components": comps, "students": students, "section": section}
    # POST  {subject_id, component, max_marks, entries:[{student_id, marks}]}
    subject_id = int(body.get("subject_id") or 0)
    component = (body.get("component") or "Test 1").strip()
    max_marks = float(body.get("max_marks") or 25)
    entries = body.get("entries") or []
    kind = "test" if component.lower().startswith("test") else \
           "quiz" if component.lower() == "quiz" else \
           "lab" if component.lower() in ("lab test", "record & observation") else "assignment"
    n = 0
    for e in entries:
        marks = e.get("marks")
        if marks is None or marks == "":
            continue
        marks = float(marks)
        if marks > max_marks:
            raise ApiError(400, f"Marks cannot exceed {max_marks}.", "bad_marks")
        sid = int(e["student_id"])
        existing = one(con.execute(
            "SELECT id FROM assessments WHERE student_id = ? AND subject_id = ? AND name = ?",
            (sid, subject_id, component)))
        if existing:
            con.execute("UPDATE assessments SET marks = ? WHERE id = ?",
                        (marks, existing["id"]))
        else:
            con.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, subject_id, component, kind, max_marks, marks, max_marks,
                         today_ist().isoformat()))
        n += 1
    con.commit()
    return {"ok": True, "saved": n,
            "message": f"{component} marks saved for {n} student{'s' if n != 1 else ''}."}


def h_staff_notices(con, h, q, user, body, notice_id=None):
    require_role(user, "staff")
    if h.command == "POST":
        title = (body.get("title") or "").strip()
        text = (body.get("body") or "").strip()
        category = body.get("category") or "circular"
        if len(title) < 5 or len(text) < 10:
            raise ApiError(400, "Add a title and a message.", "bad_notice")
        con.execute("""INSERT INTO notices (title, body, category, audience_branch,
                       audience_sem, published_by, published_on, pinned)
                       VALUES (?,?,?,?,?,?,?,?)""",
                    (title, text, category,
                     body.get("audience_branch") or None, body.get("audience_sem") or None,
                     user["id"], today_ist().isoformat(), 1 if body.get("pinned") else 0))
        con.commit()
        return {"ok": True, "message": "Notice published to parents."}
    if h.command == "DELETE":
        con.execute("DELETE FROM notices WHERE id = ?", (notice_id,))
        con.commit()
        return {"ok": True}
    items = rows(con.execute(
        """SELECT n.id, n.title, n.category, n.published_on, n.pinned,
                  (SELECT COUNT(*) FROM notice_reads r WHERE r.notice_id = n.id) reads
           FROM notices n ORDER BY n.id DESC"""))
    for i in items:
        i["date_label"] = fmt_date(i["published_on"])
    return {"items": items}


def h_staff_feedback(con, h, q, user, body):
    require_role(user, "staff")
    if h.command == "POST":
        sid = int(body.get("student_id") or 0)
        msg = (body.get("message") or "").strip()
        if not sid or len(msg) < 10:
            raise ApiError(400, "Pick a student and write a remark.", "bad_feedback")
        con.execute("""INSERT INTO feedback (student_id, staff_id, on_date, tone, message, category)
                       VALUES (?,?,?,?,?,?)""",
                    (sid, user["id"], today_ist().isoformat(),
                     body.get("tone") or "info", msg, body.get("category") or "academic"))
        con.commit()
        return {"ok": True, "message": "Remark shared with the parent."}
    items = rows(con.execute(
        """SELECT f.id, f.on_date, f.tone, f.message, f.category, st.name AS student,
                  st.usn FROM feedback f JOIN students st ON st.id = f.student_id
           WHERE f.staff_id = ? ORDER BY f.id DESC LIMIT 30""", (user["id"],)))
    for i in items:
        i["date_label"] = fmt_date(i["on_date"])
    return {"items": items}


def h_staff_students(con, h, q, user, body):
    require_role(user, "staff")
    term = (q.get("q", [""])[0] or "").strip()
    like = f"%{term}%"
    items = rows(con.execute(
        """SELECT st.id, st.usn, st.name, st.semester, st.section, b.short AS branch,
                  b.id AS branch_id
           FROM students st JOIN branches b ON b.id = st.branch_id
           WHERE st.name LIKE ? OR st.usn LIKE ? ORDER BY st.usn LIMIT 60""", (like, like)))
    for i in items:
        agg = one(con.execute(
            """SELECT COUNT(*) n, SUM(CASE WHEN status IN ('present','late','od') THEN 1 ELSE 0 END) p
               FROM attendance WHERE student_id = ?""", (i["id"],)))
        i["attendance"] = round(100.0 * (agg["p"] or 0) / agg["n"], 1) if agg["n"] else None
    return {"items": items, "term": term}


def h_staff_student(con, h, q, user, body, sid):
    require_role(user, "staff")
    st = one(con.execute(
        """SELECT st.*, b.short AS branch, b.name AS branch_name FROM students st
           JOIN branches b ON b.id = st.branch_id WHERE st.id = ?""", (sid,)))
    if not st:
        raise ApiError(404, "Student not found.", "not_found")
    subs = attendance_summary(con, st["id"])
    return {"student": {k: st[k] for k in ("id", "usn", "name", "semester", "section",
                                          "branch", "branch_name")},
            "attendance": overall_attendance(subs), "subjects": subs,
            "feedback": rows(con.execute(
                """SELECT f.on_date, f.tone, f.message, s.name AS staff_name
                   FROM feedback f JOIN staff s ON s.id = f.staff_id
                   WHERE f.student_id = ? ORDER BY f.id DESC""", (sid,)))}


def h_staff_leaves(con, h, q, user, body, leave_id=None):
    require_role(user, "staff")
    if h.command == "PATCH":
        status = body.get("status")
        if status not in ("approved", "rejected"):
            raise ApiError(400, "Invalid action.", "bad_status")
        con.execute("UPDATE leaves SET status = ?, decided_by = ?, remark = ? WHERE id = ?",
                    (status, user["id"], body.get("remark"), leave_id))
        con.commit()
        return {"ok": True}
    items = rows(con.execute(
        """SELECT l.*, st.name AS student, st.usn FROM leaves l
           JOIN students st ON st.id = l.student_id ORDER BY l.status = 'pending' DESC,
           date(l.applied_on) DESC"""))
    for i in items:
        i["from_label"] = fmt_date(i["from_date"])
        i["to_label"] = fmt_date(i["to_date"])
        i["applied_label"] = fmt_date(i["applied_on"])
    return {"items": items}


# --------------------------------------------------------------------------- #
# router
# --------------------------------------------------------------------------- #
ROUTES = [
    ("GET",  r"^/api/meta$", h_meta, None),
    ("POST", r"^/api/auth/otp$", h_send_otp, None),
    ("POST", r"^/api/auth/verify$", h_verify_otp, None),
    ("POST", r"^/api/staff/login$", h_staff_login, None),
    ("GET",  r"^/api/me$", h_me, "any"),
    ("POST", r"^/api/auth/logout$", h_logout, "any"),
    ("GET",  r"^/api/children$", lambda con, h, q, u, b: children_of(con, u["id"]), "parent"),
    ("GET",  r"^/api/child/(\d+)/dashboard$", h_dashboard, "parent"),
    ("GET",  r"^/api/child/(\d+)/attendance$", h_attendance, "parent"),
    ("GET",  r"^/api/child/(\d+)/academics$", h_academics, "parent"),
    ("GET",  r"^/api/child/(\d+)/timetable$", h_timetable, "parent"),
    ("GET",  r"^/api/child/(\d+)/assignments$", h_assignments, "parent"),
    ("GET",  r"^/api/child/(\d+)/notices$", h_notices, "parent"),
    ("GET",  r"^/api/child/(\d+)/feedback$", h_feedback, "parent"),
    ("GET",  r"^/api/child/(\d+)/fees$", h_fees, "parent"),
    ("GET",  r"^/api/child/(\d+)/profile$", h_profile, "parent"),
    ("GET",  r"^/api/child/(\d+)/leaves$", h_leaves, "parent"),
    ("POST", r"^/api/child/(\d+)/leaves$", h_leaves, "parent"),
    ("POST", r"^/api/notices/(\d+)/read$", h_notice_read, "parent"),
    ("GET",  r"^/api/staff/overview$", h_staff_overview, "staff"),
    ("GET",  r"^/api/staff/roster$", h_staff_roster, "staff"),
    ("POST", r"^/api/staff/attendance$", h_staff_mark_attendance, "staff"),
    ("GET",  r"^/api/staff/cie$", h_staff_cie, "staff"),
    ("POST", r"^/api/staff/cie$", h_staff_cie, "staff"),
    ("GET",  r"^/api/staff/notices$", h_staff_notices, "staff"),
    ("POST", r"^/api/staff/notices$", h_staff_notices, "staff"),
    ("DELETE", r"^/api/staff/notices/(\d+)$",
     lambda con, h, q, u, b, nid: h_staff_notices(con, h, q, u, b, notice_id=nid), "staff"),
    ("GET",  r"^/api/staff/feedback$", h_staff_feedback, "staff"),
    ("POST", r"^/api/staff/feedback$", h_staff_feedback, "staff"),
    ("GET",  r"^/api/staff/students$", h_staff_students, "staff"),
    ("GET",  r"^/api/staff/student/(\d+)$", h_staff_student, "staff"),
    ("GET",  r"^/api/staff/leaves$", h_staff_leaves, "staff"),
    ("PATCH", r"^/api/staff/leaves/(\d+)$",
     lambda con, h, q, u, b, lid: h_staff_leaves(con, h, q, u, b, leave_id=lid), "staff"),
]

# handlers that take a trailing numeric path arg instead of the (con,h,q,user,body) shape
ARG_ROUTES = {
    "h_dashboard", "h_attendance", "h_academics", "h_timetable", "h_assignments",
    "h_notices", "h_feedback", "h_fees", "h_profile", "h_leaves", "h_staff_student",
}


class Handler(BaseHTTPRequestHandler):
    server_version = "AJIETPulse/1.0"
    protocol_version = "HTTP/1.1"

    # ---------------------------------------------------------------- plumbing
    def log_message(self, fmt, *args):
        if os.environ.get("QUIET"):
            return
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _send(self, status, payload=None, content_type="application/json", extra=None,
              body_bytes=None):
        data = body_bytes if body_bytes is not None else (
            json.dumps(payload, default=str).encode() if payload is not None else b"")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def _json_body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8") or "{}")
        except json.JSONDecodeError:
            raise ApiError(400, "Malformed request body.", "bad_json")

    # ------------------------------------------------------------------- verbs
    def do_GET(self):
        self.route("GET")

    def do_POST(self):
        self.route("POST")

    def do_PATCH(self):
        self.route("PATCH")

    def do_DELETE(self):
        self.route("DELETE")

    def do_HEAD(self):
        self.route("GET")

    def do_OPTIONS(self):
        self._send(204, extra={"Allow": "GET,POST,PATCH,DELETE,OPTIONS"})

    def route(self, method):
        parsed = urlparse(self.path)
        path = parsed.path
        query = {k: v for k, v in parse_qs(parsed.query).items()}
        if path.startswith("/api/"):
            return self.handle_api(method, path, query)
        return self.serve_static(path)

    # -------------------------------------------------------------------- api
    def handle_api(self, method, path, query):
        started = time.time()
        con = db()
        try:
            body = self._json_body() if method in ("POST", "PATCH") else {}
            for route_method, pattern, fn, scope in ROUTES:
                m = re.match(pattern, path)
                if m and route_method == method:
                    user = None
                    if scope:
                        user = current_user(con, self)
                        if scope != "any":
                            require_role(user, scope)
                    args = [int(g) for g in m.groups() if g.isdigit()]
                    if args:
                        result = fn(con, self, query, user, body, *args)
                    else:
                        result = fn(con, self, query, user, body)
                    elapsed = int((time.time() - started) * 1000)
                    return self._send(200, result, extra={
                        "Cache-Control": "no-store",
                        "X-Response-Time": f"{elapsed}ms"})
            return self._send(404, {"error": "Unknown endpoint", "code": "no_route"})
        except ApiError as e:
            return self._send(e.status, {"error": e.message, "code": e.code},
                              extra={"Cache-Control": "no-store"})
        except Exception:
            traceback.print_exc()
            return self._send(500, {"error": "Something went wrong on the server.",
                                    "code": "server_error"},
                              extra={"Cache-Control": "no-store"})
        finally:
            con.close()

    # ----------------------------------------------------------------- static
    def serve_static(self, path):
        if path in ("/", "/index.html"):
            rel = "index.html"
        elif path in ("/admin", "/admin/", "/staff"):
            rel = "admin.html"
        else:
            rel = path.lstrip("/")
        # candidate locations (support /app/ prefix when hosted under a sub-path)
        rel = re.sub(r"^app/", "", rel)
        full = os.path.normpath(os.path.join(WEB, rel))
        if not full.startswith(WEB) or not os.path.isfile(full):
            # SPA fallback for extension-less deep links
            if "." not in os.path.basename(rel):
                full = os.path.join(WEB, "index.html")
            else:
                return self._send(404, b"Not found", "text/plain")
        ext = os.path.splitext(full)[1].lower()
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ext == ".webmanifest":
            ctype = "application/manifest+json"
        if ext == ".svg":
            ctype = "image/svg+xml"
        if ext == ".js":
            ctype = "text/javascript"
        cache = "public, max-age=604800"
        if os.path.basename(full) in ("sw.js", "index.html", "admin.html",
                                      "manifest.webmanifest"):
            cache = "no-cache"
        try:
            with open(full, "rb") as fh:
                data = fh.read()
        except OSError:
            return self._send(404, b"Not found", "text/plain")
        return self._send(200, content_type=ctype, body_bytes=data,
                          extra={"Cache-Control": cache,
                                 "Service-Worker-Allowed": "/"})


# --------------------------------------------------------------------------- #
# main
# --------------------------------------------------------------------------- #
def ensure_db():
    if not os.path.exists(DB_PATH):
        print("No database found - seeding demo data ...")
        import subprocess
        subprocess.check_call([sys.executable, os.path.join(BASE, "server", "seed.py")])


def main():
    ensure_db()
    host = "0.0.0.0"
    srv = ThreadingHTTPServer((host, PORT), Handler)
    srv.daemon_threads = True
    print(f"  AJIET Pulse  →  http://{host}:{PORT}   (INSTITUTE: {INSTITUTE['short']})")
    print(f"  parent app   →  http://localhost:{PORT}/")
    print(f"  staff panel  →  http://localhost:{PORT}/admin")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n  stopped")


if __name__ == "__main__":
    main()
