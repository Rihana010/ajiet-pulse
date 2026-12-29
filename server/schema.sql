-- AJIET Pulse :: schema
-- SQLite, no external dependencies.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS branches (
  id        INTEGER PRIMARY KEY,
  code      TEXT UNIQUE NOT NULL,
  name      TEXT NOT NULL,
  short     TEXT NOT NULL,
  hod       TEXT
);

CREATE TABLE IF NOT EXISTS staff (
  id          INTEGER PRIMARY KEY,
  staff_code  TEXT UNIQUE NOT NULL,   -- e.g. AJ-FAC-118
  name        TEXT NOT NULL,
  dept        TEXT NOT NULL,
  designation TEXT NOT NULL,
  email       TEXT,
  phone       TEXT,
  password    TEXT NOT NULL,          -- demo build: plain, production => bcrypt/argon2
  role        TEXT NOT NULL DEFAULT 'faculty'  -- faculty | admin
);

CREATE TABLE IF NOT EXISTS students (
  id            INTEGER PRIMARY KEY,
  usn           TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  branch_id     INTEGER NOT NULL REFERENCES branches(id),
  semester      INTEGER NOT NULL,
  section       TEXT NOT NULL,
  dob           TEXT,
  blood_group   TEXT,
  email         TEXT,
  phone         TEXT,
  address       TEXT,
  admission_year INTEGER,
  mentor_id     INTEGER REFERENCES staff(id),
  hostelite     INTEGER DEFAULT 0,
  bus_route     TEXT
);

CREATE TABLE IF NOT EXISTS parents (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  phone    TEXT UNIQUE NOT NULL,   -- 10 digit mobile, used as login id
  email    TEXT,
  relation TEXT
);

CREATE TABLE IF NOT EXISTS parent_student (
  parent_id  INTEGER NOT NULL REFERENCES parents(id),
  student_id INTEGER NOT NULL REFERENCES students(id),
  PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS subjects (
  id        INTEGER PRIMARY KEY,
  code      TEXT NOT NULL,
  name      TEXT NOT NULL,
  short     TEXT NOT NULL,
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  semester  INTEGER NOT NULL,
  credits   INTEGER NOT NULL DEFAULT 3,
  kind      TEXT NOT NULL DEFAULT 'theory',  -- theory | lab | activity
  faculty_id INTEGER REFERENCES staff(id)
);

CREATE TABLE IF NOT EXISTS timetable (
  id         INTEGER PRIMARY KEY,
  branch_id  INTEGER NOT NULL,
  semester   INTEGER NOT NULL,
  section    TEXT NOT NULL,
  day        INTEGER NOT NULL,       -- 1=Mon .. 6=Sat
  period     INTEGER NOT NULL,       -- 1..7
  subject_id INTEGER REFERENCES subjects(id),  -- NULL => free hour
  room       TEXT,
  label      TEXT                    -- used when subject_id is NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  date       TEXT NOT NULL,          -- YYYY-MM-DD
  period     INTEGER NOT NULL,
  status     TEXT NOT NULL,          -- present | absent | late | od
  marked_by  INTEGER REFERENCES staff(id),
  UNIQUE (student_id, subject_id, date, period)
);
CREATE INDEX IF NOT EXISTS idx_att_student ON attendance(student_id, date);

CREATE TABLE IF NOT EXISTS assessments (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  name       TEXT NOT NULL,          -- Test 1 | Test 2 | Quiz | Assignment | Lab
  kind       TEXT NOT NULL,          -- test | quiz | assignment | lab | cie
  max_marks  REAL NOT NULL,
  marks      REAL,
  weight     REAL NOT NULL DEFAULT 0, -- contribution to CIE (scaled)
  on_date    TEXT
);
CREATE INDEX IF NOT EXISTS idx_assess_student ON assessments(student_id, subject_id);

CREATE TABLE IF NOT EXISTS results (
  id          INTEGER PRIMARY KEY,
  student_id  INTEGER NOT NULL REFERENCES students(id),
  semester    INTEGER NOT NULL,
  credits     INTEGER NOT NULL,
  sgpa        REAL NOT NULL,
  cgpa        REAL NOT NULL,
  backlogs    INTEGER NOT NULL DEFAULT 0,
  published_on TEXT NOT NULL,
  UNIQUE (student_id, semester)
);

CREATE TABLE IF NOT EXISTS assignments (
  id         INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  branch_id  INTEGER NOT NULL,
  semester   INTEGER NOT NULL,
  section    TEXT NOT NULL,
  title      TEXT NOT NULL,
  detail     TEXT,
  max_marks  REAL NOT NULL DEFAULT 10,
  given_on   TEXT NOT NULL,
  due_date   TEXT NOT NULL,
  created_by INTEGER REFERENCES staff(id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id            INTEGER PRIMARY KEY,
  assignment_id INTEGER NOT NULL REFERENCES assignments(id),
  student_id    INTEGER NOT NULL REFERENCES students(id),
  status        TEXT NOT NULL DEFAULT 'pending',  -- pending | submitted | late | graded
  marks         REAL,
  submitted_on  TEXT,
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS notices (
  id              INTEGER PRIMARY KEY,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  category        TEXT NOT NULL,     -- exam | fee | event | circular | academic
  audience_branch INTEGER,           -- NULL => all branches
  audience_sem    INTEGER,           -- NULL => all semesters
  published_by    INTEGER REFERENCES staff(id),
  published_on    TEXT NOT NULL,
  pinned          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notice_reads (
  notice_id INTEGER NOT NULL REFERENCES notices(id),
  parent_id INTEGER NOT NULL REFERENCES parents(id),
  read_on   TEXT NOT NULL,
  PRIMARY KEY (notice_id, parent_id)
);

CREATE TABLE IF NOT EXISTS feedback (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  staff_id   INTEGER NOT NULL REFERENCES staff(id),
  on_date    TEXT NOT NULL,
  tone       TEXT NOT NULL DEFAULT 'info',  -- positive | concern | info
  message    TEXT NOT NULL,
  category   TEXT                        -- academic | attendance | behaviour | placement
);

CREATE TABLE IF NOT EXISTS fees (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  academic_year TEXT NOT NULL,
  particulars TEXT NOT NULL,
  total      REAL NOT NULL,
  paid       REAL NOT NULL DEFAULT 0,
  due_date   TEXT NOT NULL,
  receipt_no TEXT
);

CREATE TABLE IF NOT EXISTS leaves (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  from_date  TEXT NOT NULL,
  to_date    TEXT NOT NULL,
  reason     TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  applied_on TEXT NOT NULL,
  decided_by INTEGER REFERENCES staff(id),
  remark     TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  role       TEXT NOT NULL,   -- parent | staff
  user_id    INTEGER NOT NULL,
  created_on TEXT NOT NULL,
  expires_on TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_codes (
  phone      TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  created_on TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exams (
  id         INTEGER PRIMARY KEY,
  branch_id  INTEGER NOT NULL,
  semester   INTEGER NOT NULL,
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  exam_date  TEXT NOT NULL,
  session    TEXT NOT NULL DEFAULT 'FN',   -- FN | AN
  room       TEXT
);
