"""
Seed the AJIET Pulse database with realistic demo data.

Every run rebuilds data/ajiet.db from scratch. Dates are generated relative to
"today" so the app always looks current, whatever day you run it.

    python3 server/seed.py
"""
import os
import random
import sqlite3
from datetime import date, datetime, timedelta, timezone

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE, "data", "ajiet.db")
SCHEMA = os.path.join(BASE, "server", "schema.sql")

IST = timezone(timedelta(hours=5, minutes=30))
TODAY = datetime.now(IST).date()
rnd = random.Random(20261229)          # deterministic demo data


def d(offset_days: int) -> str:
    return (TODAY + timedelta(days=offset_days)).isoformat()


def last_weekday(count: int):
    """The most recent `count` Mon-Fri dates, oldest first."""
    out, cur = [], TODAY
    while len(out) < count:
        if cur.weekday() < 5:
            out.append(cur)
        cur -= timedelta(days=1)
    return list(reversed(out))


HOLIDAYS = {date(TODAY.year, 11, 1), date(TODAY.year, 12, 25),
            date(TODAY.year + 1, 1, 1), date(TODAY.year + 1, 1, 15),
            date(TODAY.year, 9, 8)}


# --------------------------------------------------------------------------- #
# reference data
# --------------------------------------------------------------------------- #
BRANCHES = [
    ("CV",  "Civil Engineering", "Civil", "Dr. Gururaj Kulkarni"),
    ("CSE", "Computer Science & Engineering", "CSE", "Dr. Manjunath Hegde"),
    ("CSD", "Computer Science & Engineering (AI & ML)", "CSE (AI&ML)", "Dr. Sudhir Naik"),
    ("AIDS","Artificial Intelligence & Data Science", "AI & DS", "Dr. Prashanth Amin"),
    ("ECE", "Electronics & Communication Engineering", "E&C", "Prof. Anil Monteiro"),
    ("ISE", "Information Science & Engineering", "ISE", "Prof. Vinutha Bhat"),
    ("ME",  "Mechanical Engineering", "Mech", "Dr. Rajesh Poojary"),
]

STAFF = [
    ("AJ-FAC-101", "Dr. Shantharama Rai C", "Administration", "Principal", "principal@ajiet.edu.in", "9845000101", "admin"),
    ("AJ-FAC-118", "Dr. Manjunath Hegde", "Computer Science & Engineering", "Professor & HoD", "manjunath.hegde@ajiet.edu.in", "9845000118", "faculty"),
    ("AJ-FAC-124", "Prof. Sandhya Kamath", "Computer Science & Engineering", "Associate Professor", "sandhya.kamath@ajiet.edu.in", "9845000124", "faculty"),
    ("AJ-FAC-131", "Prof. Rajesh Poojary", "Computer Science & Engineering", "Assistant Professor", "rajesh.poojary@ajiet.edu.in", "9845000131", "faculty"),
    ("AJ-FAC-146", "Dr. Sudhir Naik", "Computer Science & Engineering", "Professor", "sudhir.naik@ajiet.edu.in", "9845000146", "faculty"),
    ("AJ-FAC-152", "Prof. Vinutha Bhat", "Information Science & Engineering", "Associate Professor", "vinutha.bhat@ajiet.edu.in", "9845000152", "faculty"),
    ("AJ-FAC-160", "Prof. Deepak Shenoy", "Information Science & Engineering", "Assistant Professor", "deepak.shenoy@ajiet.edu.in", "9845000160", "faculty"),
    ("AJ-FAC-171", "Dr. Reshma D'Souza", "Computer Science & Engineering", "Associate Professor", "reshma.dsouza@ajiet.edu.in", "9845000171", "faculty"),
    ("AJ-FAC-180", "Prof. Girish Amin", "Physical Education", "Physical Education Director", "girish.amin@ajiet.edu.in", "9845000180", "faculty"),
]

MALE = ["Aditya", "Rohan", "Nikhil", "Shreyas", "Ananth", "Pratham", "Dhanush", "Sagar",
        "Yathish", "Karthik", "Vivek", "Chetan", "Manish", "Rakshit", "Sujan", "Ashwin",
        "Harshith", "Prajwal", "Vinyas", "Deekshith", "Sandesh", "Akshay", "Kiran",
        "Varun", "Tejas", "Shashank", "Abhishek", "Nithin", "Hrishikesh", "Sameer"]
FEMALE = ["Aditi", "Ananya", "Shreya", "Nandini", "Pratiksha", "Sneha", "Rakshitha",
          "Divya", "Aishwarya", "Meghana", "Shruthi", "Pooja", "Kavya", "Swathi",
          "Anusha", "Deeksha", "Sanjana", "Vaishnavi", "Apoorva", "Trisha", "Riya",
          "Gagana", "Spoorthi", "Harshitha", "Bhoomika", "Chaithra", "Varsha", "Naksha"]
SURNAME = ["Shetty", "Hegde", "Rai", "Kamath", "Poojary", "Bhat", "Shenoy", "D'Souza",
           "Pinto", "Monteiro", "Acharya", "Nayak", "Gowda", "Kulkarni", "Naik",
           "Suvarna", "Salian", "Bhandary", "Amin", "Karkera", "Rodrigues", "Moger"]

ROOMS = ["A-201", "A-202", "A-205", "A-210", "B-104", "B-106", "C-301"]

# code, name, short, semester, credits, kind, faculty index
CSE5_SUBJECTS = [
    ("BCS501",  "Software Engineering & Project Management", "SEPM", 5, 4, "theory", 1),
    ("BCS502",  "Computer Networks", "CN", 5, 4, "theory", 2),
    ("BCS503",  "Theory of Computation", "TOC", 5, 3, "theory", 3),
    ("BCS504",  "Artificial Intelligence", "AI", 5, 3, "theory", 4),
    ("BCSL505", "Computer Networks Laboratory", "CN Lab", 5, 1, "lab", 2),
    ("BCSL506", "Software Engineering Laboratory", "SE Lab", 5, 1, "lab", 7),
    ("BSCK507", "Kannada Kali / Constitution of India", "AEC", 5, 1, "activity", 8),
]
ISE3_SUBJECTS = [
    ("BIS301",  "Discrete Mathematical Structures", "DMS", 3, 3, "theory", 5),
    ("BIS302",  "Object Oriented Programming with Java", "Java", 3, 4, "theory", 6),
    ("BIS303",  "Computer Organization & Architecture", "COA", 3, 3, "theory", 5),
    ("BIS304",  "Operating Systems", "OS", 3, 3, "theory", 6),
    ("BISL305", "Data Structures Laboratory", "DS Lab", 3, 1, "lab", 6),
    ("BISL306", "Java Programming Laboratory", "Java Lab", 3, 1, "lab", 5),
    ("BSCK307", "Kannada Kali / Constitution of India", "AEC", 3, 1, "activity", 8),
]

# day, period, subject short-code (None = free hour)
CSE5_TT = {
    1: [(1, "SEPM"), (2, "CN"), (3, "TOC"), (4, "CN Lab"), (6, "AI")],
    2: [(1, "CN"), (2, "TOC"), (3, "SEPM"), (4, "SE Lab"), (6, "AI")],
    3: [(1, "TOC"), (2, "SEPM"), (3, "CN"), (4, "AI"), (5, "AEC"), (6, "TOC")],
    4: [(1, "CN"), (2, "AI"), (3, "SEPM"), (4, "TOC"), (5, "SEPM")],
    5: [(1, "AI"), (2, "CN"), (3, "TOC"), (4, "SEPM")],
    6: [(1, "SEPM"), (2, "CN"), (3, "TOC"), (4, "AI")],   # odd Saturdays only
}
ISE3_TT = {
    1: [(1, "DMS"), (2, "Java"), (3, "COA"), (4, "DS Lab")],
    2: [(1, "OS"), (2, "COA"), (3, "Java"), (4, "Java Lab")],
    3: [(1, "Java"), (2, "OS"), (3, "DMS"), (4, "COA"), (5, "AEC")],
    4: [(1, "DMS"), (2, "Java"), (3, "OS"), (4, "COA")],
    5: [(1, "OS"), (2, "DMS"), (3, "Java")],
    6: [(1, "DMS"), (2, "OS"), (3, "Java")],
}

FREE_LABELS = {5: "Library / Self study", 7: "Mentoring hour"}


def main():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    for suffix in ("-wal", "-shm"):
        p = DB_PATH + suffix
        if os.path.exists(p):
            os.remove(p)

    con = sqlite3.connect(DB_PATH)
    con.executescript(open(SCHEMA).read())
    cur = con.cursor()

    # ---------------------------------------------------------------- branches
    for code, name, short, hod in BRANCHES:
        cur.execute("INSERT INTO branches (code, name, short, hod) VALUES (?,?,?,?)",
                    (code, name, short, hod))
    branch = {r[1]: r[0] for r in cur.execute("SELECT id, code FROM branches")}

    # ------------------------------------------------------------------- staff
    for code, name, dept, desig, email, phone, role in STAFF:
        cur.execute("""INSERT INTO staff (staff_code, name, dept, designation, email,
                       phone, password, role) VALUES (?,?,?,?,?,?,'ajiet@123',?)""",
                    (code, name, dept, desig, email, phone, role))
    staff_ids = {}
    for sid, sname in cur.execute("SELECT id, name FROM staff"):
        staff_ids[sname] = sid
    mentor_id = staff_ids["Dr. Manjunath Hegde"]

    # ---------------------------------------------------------------- subjects
    def add_subjects(rows, br_code, sem):
        out = {}
        for code, name, short, s, credits, kind, fac_idx in rows:
            fac = staff_ids[STAFF[fac_idx][1]]
            cur.execute("""INSERT INTO subjects (code, name, short, branch_id, semester,
                           credits, kind, faculty_id) VALUES (?,?,?,?,?,?,?,?)""",
                        (code, name, short, branch[br_code], s, credits, kind, fac))
            out[short] = cur.lastrowid
        return out

    cse5 = add_subjects(CSE5_SUBJECTS, "CSE", 5)
    ise3 = add_subjects(ISE3_SUBJECTS, "ISE", 3)
    # a couple of extra sem-5 ISE subjects so the second child's data isn't thin
    ise5 = add_subjects([("BIS501", "Software Engineering", "SE", 5, 4, "theory", 5),
                         ("BIS502", "Computer Networks", "CN", 5, 4, "theory", 6),
                         ("BIS503", "Information Storage & Management", "ISM", 5, 3, "theory", 5),
                         ("BISL504", "Networks Laboratory", "Net Lab", 5, 1, "lab", 6)], "ISE", 5)

    # --------------------------------------------------------------- timetable
    def add_tt(tt, subj_map, br_code, sem, section):
        for day, slots in tt.items():
            used = set()
            for period, short in slots:
                span = 2 if short.endswith("Lab") else 1
                used.update(range(period, period + span))
            for period, short in slots:
                span = 2 if short.endswith("Lab") else 1
                for k in range(span):
                    cur.execute("""INSERT INTO timetable (branch_id, semester, section, day,
                                   period, subject_id, room) VALUES (?,?,?,?,?,?,?)""",
                                (branch[br_code], sem, section, day, period + k,
                                 subj_map[short], rnd.choice(ROOMS)))
            for period in range(1, 8):
                if period in used:
                    continue
                cur.execute("""INSERT INTO timetable (branch_id, semester, section, day,
                               period, subject_id, room, label) VALUES (?,?,?,?,?,NULL,?,?)""",
                            (branch[br_code], sem, section, day, period,
                             None, FREE_LABELS.get(period, "Free hour")))

    add_tt(CSE5_TT, cse5, "CSE", 5, "A")
    add_tt(ISE3_TT, ise3, "ISE", 3, "B")

    # ---------------------------------------------------------------- students
    used_names = set()

    def make_name(gender=None):
        for _ in range(200):
            g = gender or rnd.choice(["M", "F"])
            first = rnd.choice(MALE if g == "M" else FEMALE)
            sur = rnd.choice(SURNAME)
            if (first, sur) not in used_names:
                used_names.add((first, sur))
                return f"{first} {sur}", g
        return f"Student {len(used_names)}", "M"

    def add_student(usn, name, br, sem, section, adm_year, hostel=False, route=None):
        mnt = (staff_ids["Prof. Vinutha Bhat"] if br == "ISE" else mentor_id)
        cur.execute("""INSERT INTO students (usn, name, branch_id, semester, section, dob,
                       blood_group, email, phone, address, admission_year, mentor_id,
                       hostelite, bus_route) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (usn, name, branch[br], sem, section,
                     d(-rnd.randint(7300, 7800)), rnd.choice(["A+", "B+", "O+", "AB+", "O-", "A-"]),
                     f"{usn.lower()}@ajiet.edu.in", f"9{rnd.randint(100000000, 899999999)}",
                     f"{rnd.choice(['Kottara', 'Kadri', 'Surathkal', 'Bendoor', 'Kavoor', 'Ullal'])}, Mangaluru - 5750{rnd.randint(10, 20)}",
                     adm_year, mnt, 1 if hostel else 0, route))
        return cur.lastrowid

    cse5a_ids = []
    aditi_id = None
    # hero student first so she gets a stable USN
    aditi_name, _ = make_name("F")
    aditi_id = add_student("4AJ24CS018", aditi_name, "CSE", 5, "A", 2024, route="Route 7 - Kadri")
    cse5a_ids.append(aditi_id)
    for i in range(1, 30):
        nm, g = make_name()
        cse5a_ids.append(add_student(f"4AJ24CS{19 + i:03d}", nm, "CSE", 5, "A", 2024))

    rohan_name, _ = make_name("M")
    rohan_id = add_student("4AJ25IS042", rohan_name, "ISE", 3, "B", 2025, route="Route 7 - Kadri")
    ise3b_ids = [rohan_id]
    for i in range(1, 24):
        nm, g = make_name()
        ise3b_ids.append(add_student(f"4AJ25IS{43 + i:03d}", nm, "ISE", 3, "B", 2025))

    # ----------------------------------------------------------------- parents
    cur.execute("""INSERT INTO parents (name, phone, email, relation)
                   VALUES ('Ramesh Shetty', '9845012345', 'ramesh.shetty@gmail.com', 'Father')""")
    parent_id = cur.lastrowid
    cur.execute("INSERT INTO parent_student (parent_id, student_id) VALUES (?,?)",
                (parent_id, aditi_id))
    cur.execute("INSERT INTO parent_student (parent_id, student_id) VALUES (?,?)",
                (parent_id, rohan_id))
    # a second demo parent so two OTP numbers can be tried
    cur.execute("""INSERT INTO parents (name, phone, email, relation)
                   VALUES ('Sowmya Bhat', '9845098765', 'sowmya.bhat@gmail.com', 'Mother')""")
    parent2 = cur.lastrowid
    cur.execute("INSERT INTO parent_student (parent_id, student_id) VALUES (?,?)",
                (parent2, cse5a_ids[4]))

    # -------------------------------------------------------------- attendance
    # per (student, subject) target attendance ratio
    def targets(student_count, subjects, seeded=None):
        out = {}
        for sid in range(student_count):
            for short in subjects:
                out[(sid, short)] = rnd.uniform(0.70, 0.98)
        if seeded:
            for (sid, short), val in seeded.items():
                out[(sid, short)] = val
        return out

    session_dates = [dt for dt in last_weekday(42) if dt not in HOLIDAYS]

    aditi_targets = {"SEPM": 0.93, "CN": 0.90, "TOC": 0.71, "AI": 0.86,
                     "CN Lab": 1.0, "SE Lab": 0.93, "AEC": 0.88}
    ratio = targets(len(cse5a_ids), [s for s in cse5])
    ratio.update({(0, k): v for k, v in aditi_targets.items()})
    for short in ("TOC", "AEC"):            # force one more borderline case
        ratio[(5, short)] = 0.68
    ratio[(9, "CN")] = 0.73

    def seed_attendance(ids, subj_map, targets_map, tt):
        # collect the session list per (date) using timetable of the matching day
        sessions_by_subject = {}
        for dt in session_dates:
            slots = tt.get(dt.weekday() + 1, [])
            if dt.weekday() == 5 and dt.day > 21:       # only 1st/3rd Saturday
                slots = []
            for period, short in slots:
                sessions_by_subject.setdefault(short, []).append((dt.isoformat(), period))
        rows = []
        for idx, sid in enumerate(ids):
            for short, sessions in sessions_by_subject.items():
                if short not in subj_map:
                    continue
                tgt = targets_map.get((idx, short), 0.9)
                n = len(sessions)
                absent_n = max(0, round(n * (1 - tgt)))
                absent_at = set()
                if absent_n:
                    step = max(1, n // absent_n)
                    k = 0
                    while len(absent_at) < absent_n and k < n:
                        absent_at.add(k)
                        k += step
                    while len(absent_at) < absent_n:
                        absent_at.add(rnd.randrange(n))
                for j, (dt, period) in enumerate(sessions):
                    status = "absent" if j in absent_at else (
                        "late" if rnd.random() < 0.02 else "present")
                    rows.append((sid, subj_map[short], dt, period, status))
        return rows

    rows = seed_attendance(cse5a_ids, cse5, ratio, CSE5_TT)
    rows += seed_attendance(ise3b_ids, ise3, targets(len(ise3b_ids), list(ise3)), ISE3_TT)
    cur.executemany("""INSERT OR IGNORE INTO attendance (student_id, subject_id, date,
                       period, status) VALUES (?,?,?,?,?)""", rows)

    # ------------------------------------------------------------- assessments
    def marks_for(subject_short, idx, sid):
        base = rnd.uniform(0.55, 0.95)
        if sid in (aditi_id,):
            base = {"SEPM": 0.88, "CN": 0.80, "TOC": 0.62, "AI": 0.78, "AEC": 0.84}.get(subject_short, 0.8)
        return base

    theory = [s for s in cse5 if not s.endswith("Lab") and s != "AEC"]
    for idx, sid in enumerate(cse5a_ids):
        for short in cse5:
            smap = cse5[short]
            base = marks_for(short, idx, sid)
            if short.endswith("Lab"):
                rec = round(base * 20)
                test = round(base * 30)
                cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                               max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                            (sid, smap, "Record & Observation", "lab", 20, rec, 20, d(-24)))
                cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                               max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                            (sid, smap, "Lab Test", "lab", 30, test, 30, d(-12)))
                continue
            t1 = round(min(25, base * 25 + rnd.uniform(-3, 3)))
            t2 = round(min(25, base * 25 + rnd.uniform(-3, 4)))
            quiz = round(min(10, base * 10 + rnd.uniform(-1.5, 1.5)))
            asgn = round(min(10, base * 10 + rnd.uniform(-1, 2)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Test 1", "test", 25, t1, 15, d(-38)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Test 2", "test", 25, t2, 15, d(-20)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Quiz", "quiz", 10, quiz, 10, d(-16)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Assignment", "assignment", 10, asgn, 10, d(-25)))
    # ISE: light data
    for idx, sid in enumerate(ise3b_ids):
        for short, smap in ise3.items():
            base = rnd.uniform(0.55, 0.95)
            if sid == rohan_id:
                base = {"DMS": 0.72, "Java": 0.90, "COA": 0.66, "OS": 0.81, "AEC": 0.77}.get(short, 0.8)
            if short.endswith("Lab"):
                cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                               max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                            (sid, smap, "Record & Observation", "lab", 20, round(base * 20), 20, d(-18)))
                cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                               max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                            (sid, smap, "Lab Test", "lab", 30, round(base * 30), 30, d(-9)))
                continue
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Test 1", "test", 25, round(base * 25 + rnd.uniform(-2, 2)), 15, d(-38)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Test 2", "test", 25, round(base * 25 + rnd.uniform(-2, 2)), 15, d(-20)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Quiz", "quiz", 10, round(base * 10 + rnd.uniform(-1, 1)), 10, d(-16)))
            cur.execute("""INSERT INTO assessments (student_id, subject_id, name, kind,
                           max_marks, marks, weight, on_date) VALUES (?,?,?,?,?,?,?,?)""",
                        (sid, smap, "Assignment", "assignment", 10, round(base * 10 + rnd.uniform(-1, 1)), 10, d(-25)))

    # ----------------------------------------------------------------- results
    for sid, sems in ((aditi_id, [(1, 8.42, 8.42, 0), (2, 8.71, 8.57, 0),
                                  (3, 8.15, 8.43, 1), (4, 8.94, 8.56, 0)]),
                      (rohan_id, [(1, 7.85, 7.85, 0), (2, 8.12, 7.99, 0)])):
        for sem, sgpa, cgpa, backlogs in sems:
            cur.execute("""INSERT INTO results (student_id, semester, credits, sgpa, cgpa,
                           backlogs, published_on) VALUES (?,?,?,?,?,?,?)""",
                        (sid, sem, 22 + sem % 3, sgpa, cgpa, backlogs, d(-400 + sem * 160)))
    for idx, sid in enumerate(cse5a_ids):
        if sid == aditi_id:
            continue
        for sem in range(1, 5):
            sgpa = round(rnd.uniform(5.6, 9.4), 2)
            cur.execute("""INSERT INTO results (student_id, semester, credits, sgpa, cgpa,
                           backlogs, published_on) VALUES (?,?,?,?,?,?,?)""",
                        (sid, sem, 22, sgpa, sgpa, 0 if sgpa > 6 else 1, d(-400 + sem * 160)))

    # ------------------------------------------------------------- assignments
    asgn_rows = [
        ("SEPM", "SRS document for mini project", "Prepare an IEEE-830 style SRS for your 8-member project team. Include use-case and class diagrams.", 10, -18, -4),
        ("CN", "Subnetting & routing worksheet", "Solve the 25 subnetting problems in Unit 3 and submit the worked sheet.", 10, -12, 2),
        ("TOC", "Regular expressions assignment", "Convert the given NFA set to DFA and derive regular expressions for all 8 problems.", 10, -9, 5),
        ("AI", "A* search case study", "Implement A* on a grid and compare with BFS on a 2-page report.", 10, -6, 9),
        ("SE Lab", "Unit testing with JUnit", "Push the JUnit test suite for your mini-project module. Screenshot the coverage report.", 15, -4, 12),
    ]
    fresh_asgn_rows = [
        ("CN Lab", "Packet capture with Wireshark", "Capture a TCP 3-way handshake and an HTTP GET. Annotate the screenshot.", 15, -1, 10),
    ]
    assign_ids = []
    for short, title, detail, maxm, given, due in asgn_rows + fresh_asgn_rows:
        cur.execute("""INSERT INTO assignments (subject_id, branch_id, semester, section, title,
                       detail, max_marks, given_on, due_date, created_by)
                       VALUES (?,?,?,?,?,?,?,?,?,?)""",
                    (cse5[short], branch["CSE"], 5, "A", title, detail, maxm,
                     d(given), d(due), staff_ids["Prof. Sandhya Kamath"]))
        assign_ids.append((cur.lastrowid, short, due, maxm))

    ise_assign = [
        ("Java", "Collections framework exercise", "Solve the 10 collection problems and submit the Java files with output screenshots.", 10, -10, 3),
        ("OS", "CPU scheduling report", "Compare FCFS, SJF and Round Robin on the given workload. Include Gantt charts.", 10, -5, 7),
    ]
    ise_assign_ids = []
    for short, title, detail, maxm, given, due in ise_assign:
        cur.execute(
            "INSERT INTO assignments (subject_id, branch_id, semester, section, title, detail,"
            " max_marks, given_on, due_date, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (ise3[short], branch["ISE"], 3, "B", title, detail, maxm,
             d(given), d(due), staff_ids["Prof. Vinutha Bhat"]))
        ise_assign_ids.append((cur.lastrowid, short, due, maxm))
    for sid in ise3b_ids:
        for aid, short, due, maxm in ise_assign_ids:
            if sid == rohan_id:
                status = "pending" if short == "Java" else "submitted"
            else:
                status = "pending" if rnd.random() < 0.3 else "submitted"
            cur.execute(
                "INSERT INTO submissions (assignment_id, student_id, status, marks, submitted_on)"
                " VALUES (?,?,?,?,?)",
                (aid, sid, status, None, d(due - 1) if status != "pending" else None))

    for sid in cse5a_ids:
        for aid, short, due, maxm in assign_ids:
            if sid == aditi_id:
                if due < -2:
                    status, marks = "graded", round(rnd.uniform(0.7, 0.95) * maxm)
                elif due < 0:
                    status, marks = "graded", round(rnd.uniform(0.6, 0.9) * maxm)
                else:
                    status, marks = ("pending", None) if short in ("TOC", "CN Lab") else ("submitted", None)
                cur.execute("""INSERT INTO submissions (assignment_id, student_id, status,
                               marks, submitted_on) VALUES (?,?,?,?,?)""",
                            (aid, sid, status, marks, d(due - 1) if status != "pending" else None))
            else:
                r = rnd.random()
                status = "graded" if due < -2 else ("pending" if r < 0.25 else "submitted")
                cur.execute("""INSERT INTO submissions (assignment_id, student_id, status,
                               marks, submitted_on) VALUES (?,?,?,?,?)""",
                            (aid, sid, status,
                             round(rnd.uniform(0.5, 1) * maxm) if status == "graded" else None,
                             d(due - 1) if status != "pending" else None))

    # ----------------------------------------------------------------- notices
    notices = [
        ("VTU SEE timetable for V semester released", "exam",
         "The Visvesvaraya Technological University SEE timetable for V semester (Dec 2026 / Jan 2027) is published. Theory examinations begin on 11-01-2027. Download the detailed schedule from the Academics section. Students with attendance below 75% will not be issued hall tickets.",
         1, 0),
        ("Consolidated CIE marks published for V semester", "academic",
         "CIA/CIE marks for all V semester subjects are now visible in the app. Any discrepancy must be reported to the class teacher before 05-01-2027. No corrections will be entertained after the last working day.",
         0, -2),
        ("Parent-Teacher Meeting on 10-01-2027", "event",
         "A parent-teacher meeting for V and III semester students is scheduled on Saturday, 10-01-2027 from 10:00 AM to 1:00 PM in the respective department seminar halls. Class teachers and mentors will be available for one-to-one discussion.",
         0, -3),
        ("III instalment fee due on 10-01-2027", "fee",
         "The third instalment of tuition fee for academic year 2026-27 is due on 10-01-2027. Payments can be made at the college accounts counter or by NEFT to CANARA BANK, A/c: PRINCIPAL A J INST OF ENGG AND TECH, IFSC: CNRB0010296. A late fee of Rs 500 applies after the due date.",
         0, -5),
        ("VTU exam registration - last date 06-01-2027", "exam",
         "All V semester students must complete VTU examination registration through the college ERP by 06-01-2027. Registration fee is Rs 4,500 (theory + lab). Contact the examination cell for any assistance.",
         0, -6),
        ("Industrial visit to Infosys, Mangaluru", "event",
         "The Department of AI & Data Science is organising an industrial visit to Infosys Mangaluru on 08-01-2027 for V semester students. Bus leaves campus at 8:00 AM. Consent form must be signed by parents and submitted to the class teacher.",
         0, -8),
        ("Attendance condonation window open", "circular",
         "Students with attendance between 75% and 85% may apply for condonation with a valid medical certificate. Applications must reach the department office by 04-01-2027.",
         0, -10),
        ("Library - book return and fine waiver", "circular",
         "All issued books must be returned before the SEE. A 100% fine waiver is available until 31-12-2026 on production of the library card.",
         0, -13),
        ("SANKALP 26 - inter-college techno-cultural fest", "event",
         "AJIET's annual fest SANKALP 26 will be held on 22-23 January 2027. Events include coding, robotics, paper presentation, and cultural nights. Registration is open on the fest portal.",
         0, -16),
        ("Anti-ragging and cyber hygiene session", "circular",
         "A mandatory awareness session on anti-ragging and cyber hygiene will be conducted for all students in the Kalam auditorium as per the UGC/AICTE mandate. Attendance is compulsory.",
         0, -21),
    ]
    for title, cat, body, pinned, when in notices:
        cur.execute("""INSERT INTO notices (title, body, category, audience_branch,
                       audience_sem, published_by, published_on, pinned)
                       VALUES (?,?,?,?,?,?,?,?)""",
                    (title, body, cat, None, 5 if cat in ("academic", "exam") else None,
                     staff_ids["Dr. Sharantharam Rai C"] if False else staff_ids["Dr. Shantharama Rai C"],
                     d(when), pinned))

    # read state: everything older than 4 days already read by parent 1
    for (nid,) in cur.execute("SELECT id FROM notices").fetchall():
        pass
    for nid, published in cur.execute("SELECT id, published_on FROM notices").fetchall():
        if published < d(-4):
            cur.execute("INSERT OR IGNORE INTO notice_reads VALUES (?,?,?)",
                        (nid, parent_id, d(-3)))

    # ---------------------------------------------------------------- feedback
    feedback = [
        (-2, "concern", "attendance", "Attendance in Theory of Computation has dropped to 71%, below the VTU eligibility requirement of 85%. Please ensure regular attendance - condonation is possible between 75% and 85% only with a medical certificate."),
        (-6, "positive", "academic", "Excellent performance in the Computer Networks internal test - 23/25, the highest in section A. Her subnetting worksheet was used as a sample solution for the class."),
        (-14, "info", "placement", "Registered for the TCS NQT drive scheduled in January. Placement cell will share the admit card through this app."),
        (-26, "positive", "behaviour", "Coordinated the technical quiz for SANKALP. Good leadership and organisational skills."),
        (-40, "info", "academic", "Mini project team formed under my mentorship. Suggested problem statement: attendance analytics dashboard for departments."),
    ]
    for when, tone, cat, msg in feedback:
        cur.execute("""INSERT INTO feedback (student_id, staff_id, on_date, tone, message, category)
                       VALUES (?,?,?,?,?,?)""", (aditi_id, mentor_id, d(when), tone, msg, cat))
    cur.execute("""INSERT INTO feedback (student_id, staff_id, on_date, tone, message, category)
                   VALUES (?,?,?,?,?,?)""",
                (rohan_id, staff_ids["Prof. Vinutha Bhat"], d(-4), "concern", "attendance",
                 "Attend the Data Structures laboratory regularly - two practicals pending. Also meet me regarding the DMS internal test performance.", ))

    # -------------------------------------------------------------------- fees
    for sid, rows in ((aditi_id, [
        ("2026-27", "Tuition fee - III instalment (V sem)", 48000, 0, 12, "2027-01-10"),
        ("2026-27", "Tuition fee - I & II instalment", 96000, 96000, -120, "2026-07-15"),
        ("2026-27", "College bus - Route 7 (annual)", 18000, 18000, -150, "2026-06-20"),
        ("2026-27", "VTU examination fee (SEE V sem)", 4500, 0, 7, "2027-01-06"),
    ]), (rohan_id, [
        ("2026-27", "Tuition fee - III instalment (III sem)", 42000, 42000, -30, "2026-11-30"),
        ("2026-27", "College bus - Route 7 (annual)", 18000, 18000, -150, "2026-06-20"),
    ])):
        for i, (ay, part, total, paid, due_offset, due) in enumerate(rows):
            cur.execute("""INSERT INTO fees (student_id, academic_year, particulars, total,
                           paid, due_date, receipt_no) VALUES (?,?,?,?,?,?,?)""",
                        (sid, ay, part, total, paid, due,
                         f"AJ26-27/{sid:03d}/{i + 1:02d}" if paid else None))

    # -------------------------------------------------------------------- exams
    # VTU SEE timetable (illustrative dates for the current odd semester)
    SUBJECT_CODE = {row[0]: row[2] for row in CSE5_SUBJECTS + ISE3_SUBJECTS}
    see_rows = [("BCS501", 13, "FN", "A-201"), ("BCS502", 16, "FN", "A-201"),
                ("BCS503", 19, "FN", "A-201"), ("BCS504", 22, "FN", "A-201"),
                ("BCSL505", 25, "FN", "CN Lab"), ("BCSL506", 27, "FN", "SE Lab")]
    for short, offset, session, room in see_rows:
        cur.execute(
            "INSERT INTO exams (branch_id, semester, subject_id, exam_date, session, room)"
            " VALUES (?,?,?,?,?,?)",
            (branch["CSE"], 5, cse5[SUBJECT_CODE[short]], d(offset), session, room))
    for short, offset in (("BIS301", 13), ("BIS302", 16), ("BIS303", 19), ("BIS304", 22)):
        cur.execute(
            "INSERT INTO exams (branch_id, semester, subject_id, exam_date, session, room)"
            " VALUES (?,?,?,?,?,?)",
            (branch["ISE"], 3, ise3[SUBJECT_CODE[short]], d(offset), "AN", "B-104"))

    # ------------------------------------------------------------------- leaves
    cur.execute("""INSERT INTO leaves (student_id, from_date, to_date, reason, status,
                   applied_on, decided_by, remark) VALUES (?,?,?,?,?,?,?,?)""",
                (aditi_id, d(-22), d(-21), "Fever, hospital certificate attached", "approved",
                 d(-24), mentor_id, "Approved. Attendance marked as OD."))
    cur.execute("""INSERT INTO leaves (student_id, from_date, to_date, reason, status,
                   applied_on) VALUES (?,?,?,?,?,?)""",
                (aditi_id, d(6), d(6), "Cousin's wedding at Kundapura - family function",
                 "pending", d(-1)))

    con.commit()

    # ------------------------------------------------------------------ report
    counts = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ("students", "attendance", "assessments", "notices", "assignments",
                        "results", "fees", "feedback")}
    print("seeded", DB_PATH)
    for k, v in counts.items():
        print(f"  {k:12s} {v}")
    print(f"  today        {TODAY}")
    print(f"  hero student {aditi_name} / 4AJ24CS018 (id {aditi_id})")
    con.close()


if __name__ == "__main__":
    main()
