-- ============================================================================
-- Student Gradebook & CGPA Evaluation System (Personal Student Grade Calculator)
-- Supabase PostgreSQL Schema Migration 001
-- Preserves the 5 core tables and KSIT 2025-26 grading rules from MySQL.
--
-- Exact department values used in original Java registration (register.jsp):
--   - 'Computer Science'
--   - 'Information Science'
--   - 'Electronics & Communication'
--   - 'Mechanical Engineering'
--   - 'Civil Engineering'
-- ============================================================================

-- Helper trigger function to auto-update updated_at columns
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. semesters: Master table for academic semesters (1 to 8)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS semesters (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    semester_number INTEGER NOT NULL UNIQUE CHECK (semester_number BETWEEN 1 AND 8),
    semester_name VARCHAR(50) NOT NULL,
    academic_year VARCHAR(20) NOT NULL DEFAULT '2025-2026',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. students: Registered student accounts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    usn VARCHAR(30) NOT NULL,
    email VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    department VARCHAR(80) NOT NULL,
    semester_id INTEGER NOT NULL REFERENCES semesters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    role VARCHAR(20) NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'ADMIN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Case-insensitive uniqueness matching Java StudentDAO (LOWER(email), UPPER(usn))
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_usn_upper ON students (UPPER(usn));
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_email_lower ON students (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_students_dept_sem ON students (LOWER(department), semester_id);

-- ----------------------------------------------------------------------------
-- 3. subjects: Department-scoped subjects per semester with credit weights
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_code VARCHAR(20) NOT NULL,
    subject_name VARCHAR(120) NOT NULL,
    department VARCHAR(80) NOT NULL,
    semester_id INTEGER NOT NULL REFERENCES semesters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    credits NUMERIC(3,1) NOT NULL DEFAULT 4.0 CHECK (credits >= 0 AND credits <= 20),
    max_internal INTEGER NOT NULL DEFAULT 50 CHECK (max_internal >= 0 AND max_internal <= 200),
    max_external INTEGER NOT NULL DEFAULT 50 CHECK (max_external >= 0 AND max_external <= 200),
    max_marks INTEGER NOT NULL DEFAULT 100 CHECK (max_marks > 0),
    pass_marks INTEGER NOT NULL DEFAULT 40,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_subjects_max_marks_sum CHECK (max_marks = max_internal + max_external),
    CONSTRAINT chk_subjects_pass_marks CHECK (pass_marks >= 0 AND pass_marks <= max_marks),
    CONSTRAINT uk_subjects_id_semester UNIQUE (id, semester_id)
);

-- Matches Java SubjectDAO.existsByCode (case-insensitive global subject_code uniqueness)
CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_code_upper ON subjects (UPPER(subject_code));
CREATE INDEX IF NOT EXISTS idx_subjects_dept_sem ON subjects (LOWER(department), semester_id);

-- ----------------------------------------------------------------------------
-- 4. marks: Student marks per subject & evaluated KSIT grade metrics
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS marks (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON UPDATE CASCADE ON DELETE CASCADE,
    subject_id INTEGER NOT NULL,
    semester_id INTEGER NOT NULL REFERENCES semesters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    internal_marks INTEGER NOT NULL DEFAULT 0 CHECK (internal_marks >= 0),
    external_marks INTEGER NOT NULL DEFAULT 0 CHECK (external_marks >= 0),
    total_marks INTEGER NOT NULL DEFAULT 0 CHECK (total_marks >= 0),
    percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (percentage >= 0.00 AND percentage <= 100.00),
    grade_letter VARCHAR(5) NOT NULL DEFAULT 'F',
    grade_point NUMERIC(4,2) NOT NULL DEFAULT 0.00 CHECK (grade_point >= 0.00 AND grade_point <= 10.00),
    status VARCHAR(10) NOT NULL DEFAULT 'FAIL' CHECK (status IN ('PASS', 'FAIL')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_student_subject UNIQUE (student_id, subject_id),
    CONSTRAINT chk_marks_total_sum CHECK (total_marks = internal_marks + external_marks),
    -- ON DELETE RESTRICT prevents deleting subjects with saved marks;
    -- Composite FK (subject_id, semester_id) guarantees marks.semester_id matches subjects.semester_id.
    CONSTRAINT fk_marks_subject_semester
        FOREIGN KEY (subject_id, semester_id)
        REFERENCES subjects(id, semester_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_marks_student_sem ON marks (student_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_marks_subject ON marks (subject_id);

DROP TRIGGER IF EXISTS trg_marks_updated_at ON marks;
CREATE TRIGGER trg_marks_updated_at
    BEFORE UPDATE ON marks
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- Trigger to enforce that marks never exceed the associated subject's max_internal, max_external, or max_marks
CREATE OR REPLACE FUNCTION enforce_marks_within_subject_max()
RETURNS TRIGGER AS $$
DECLARE
    v_max_int INTEGER;
    v_max_ext INTEGER;
    v_max_tot INTEGER;
BEGIN
    SELECT max_internal, max_external, max_marks
      INTO v_max_int, v_max_ext, v_max_tot
      FROM subjects
     WHERE id = NEW.subject_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Subject id % does not exist.', NEW.subject_id;
    END IF;

    IF NEW.internal_marks > v_max_int THEN
        RAISE EXCEPTION 'internal_marks (%) exceeds subject max_internal (%).', NEW.internal_marks, v_max_int;
    END IF;

    IF NEW.external_marks > v_max_ext THEN
        RAISE EXCEPTION 'external_marks (%) exceeds subject max_external (%).', NEW.external_marks, v_max_ext;
    END IF;

    IF NEW.total_marks > v_max_tot THEN
        RAISE EXCEPTION 'total_marks (%) exceeds subject max_marks (%).', NEW.total_marks, v_max_tot;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_marks_check_subject_max ON marks;
CREATE TRIGGER trg_marks_check_subject_max
    BEFORE INSERT OR UPDATE ON marks
    FOR EACH ROW
    EXECUTE FUNCTION enforce_marks_within_subject_max();

-- Trigger to prevent lowering subject maxima below already-recorded student marks
CREATE OR REPLACE FUNCTION prevent_invalid_subject_max_reduction()
RETURNS TRIGGER AS $$
DECLARE
    v_rec_int INTEGER;
    v_rec_ext INTEGER;
    v_rec_tot INTEGER;
BEGIN
    SELECT COALESCE(MAX(internal_marks), 0),
           COALESCE(MAX(external_marks), 0),
           COALESCE(MAX(total_marks), 0)
      INTO v_rec_int, v_rec_ext, v_rec_tot
      FROM marks
     WHERE subject_id = NEW.id;

    IF NEW.max_internal < v_rec_int THEN
        RAISE EXCEPTION 'Cannot lower max_internal (%) below saved internal_marks (%).', NEW.max_internal, v_rec_int;
    END IF;

    IF NEW.max_external < v_rec_ext THEN
        RAISE EXCEPTION 'Cannot lower max_external (%) below saved external_marks (%).', NEW.max_external, v_rec_ext;
    END IF;

    IF NEW.max_marks < v_rec_tot THEN
        RAISE EXCEPTION 'Cannot lower max_marks (%) below saved total_marks (%).', NEW.max_marks, v_rec_tot;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_subjects_protect_saved_marks ON subjects;
CREATE TRIGGER trg_subjects_protect_saved_marks
    BEFORE UPDATE OF max_internal, max_external, max_marks ON subjects
    FOR EACH ROW
    EXECUTE FUNCTION prevent_invalid_subject_max_reduction();

-- ----------------------------------------------------------------------------
-- 5. grade_configuration: Configurable percentage-to-grade-point mapping
-- Default scheme: KSIT 2025-26 10-Point Scale
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS grade_configuration (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grade_letter VARCHAR(5) NOT NULL UNIQUE,
    min_percentage NUMERIC(5,2) NOT NULL,
    max_percentage NUMERIC(5,2) NOT NULL,
    grade_point NUMERIC(4,2) NOT NULL,
    description VARCHAR(60) NOT NULL,
    is_passing BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_grade_range CHECK (min_percentage >= 0.00 AND max_percentage <= 100.00 AND min_percentage <= max_percentage)
);

DROP TRIGGER IF EXISTS trg_grade_config_updated_at ON grade_configuration;
CREATE TRIGGER trg_grade_config_updated_at
    BEFORE UPDATE ON grade_configuration
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- Seed Data: Semesters (1 to 8)
-- ============================================================================
INSERT INTO semesters (semester_number, semester_name, academic_year) VALUES
(1, 'Semester 1', '2025-2026'),
(2, 'Semester 2', '2025-2026'),
(3, 'Semester 3', '2025-2026'),
(4, 'Semester 4', '2025-2026'),
(5, 'Semester 5', '2025-2026'),
(6, 'Semester 6', '2025-2026'),
(7, 'Semester 7', '2025-2026'),
(8, 'Semester 8', '2025-2026')
ON CONFLICT (semester_number) DO NOTHING;

-- ============================================================================
-- Seed Data: KSIT 2025-26 10-Point Grading Scale
-- ============================================================================
INSERT INTO grade_configuration (grade_letter, min_percentage, max_percentage, grade_point, description, is_passing) VALUES
('O',  90.00, 100.00, 10.00, 'Outstanding',   TRUE),
('A+', 80.00,  89.99,  9.00, 'Excellent',     TRUE),
('A',  70.00,  79.99,  8.00, 'Very Good',     TRUE),
('B+', 60.00,  69.99,  7.00, 'Good',          TRUE),
('B',  55.00,  59.99,  6.00, 'Above Average', TRUE),
('C',  50.00,  54.99,  5.00, 'Average',       TRUE),
('P',  40.00,  49.99,  4.00, 'Pass',          TRUE),
('F',   0.00,  39.99,  0.00, 'Fail',          FALSE)
ON CONFLICT (grade_letter) DO NOTHING;

-- ============================================================================
-- Seed Data: Sample Subjects (Computer Science - Semester 3)
-- ============================================================================
INSERT INTO subjects (subject_code, subject_name, department, semester_id, credits, max_internal, max_external, max_marks, pass_marks)
SELECT v.subject_code, v.subject_name, v.department, s.id, v.credits, v.max_internal, v.max_external, v.max_marks, v.pass_marks
FROM (VALUES
    ('21CS31', 'Data Structures and Applications', 'Computer Science', 3, 4.0, 50, 50, 100, 40),
    ('21CS32', 'Analog and Digital Electronics',   'Computer Science', 3, 4.0, 50, 50, 100, 40),
    ('21CS33', 'Computer Organization',            'Computer Science', 3, 3.0, 50, 50, 100, 40),
    ('21CS34', 'Object Oriented Programming',      'Computer Science', 3, 3.0, 50, 50, 100, 40),
    ('21MAT31','Engineering Mathematics - III',    'Computer Science', 3, 3.0, 50, 50, 100, 40)
) AS v(subject_code, subject_name, department, sem_num, credits, max_internal, max_external, max_marks, pass_marks)
JOIN semesters s ON s.semester_number = v.sem_num
WHERE NOT EXISTS (
    SELECT 1 FROM subjects sub WHERE UPPER(sub.subject_code) = UPPER(v.subject_code)
);
