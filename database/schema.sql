-- 1. Student
CREATE TABLE IF NOT EXISTS student (
    student_id SERIAL PRIMARY KEY,
    usn VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    mail_id VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phno VARCHAR(15),
    dept VARCHAR(80) NOT NULL,
    sem SMALLINT NOT NULL CHECK (sem BETWEEN 1 AND 8),
    batch VARCHAR(20),
    section VARCHAR(10) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Faculty
CREATE TABLE IF NOT EXISTS faculty (
    faculty_id SERIAL PRIMARY KEY,
    emp_code VARCHAR(30) UNIQUE,
    name VARCHAR(120) NOT NULL,
    mail_id VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phno VARCHAR(15),
    dept VARCHAR(80) NOT NULL,
    is_peer_tutoring_incharge BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Course Offering
CREATE TABLE IF NOT EXISTS course_offering (
    offering_id SERIAL PRIMARY KEY,
    course_code VARCHAR(25) NOT NULL,
    course_name VARCHAR(150) NOT NULL,
    sem SMALLINT NOT NULL CHECK (sem BETWEEN 1 AND 8),
    section VARCHAR(10) NOT NULL,
    handling_faculty_id INTEGER NOT NULL REFERENCES faculty(faculty_id) ON DELETE RESTRICT,
    UNIQUE (course_code, sem, section)
);

-- 4. Tutor-Tutee Mapping (created from uploaded marks CSV; no permanent marks table)
CREATE TABLE IF NOT EXISTS tutor_tutee_mapping (
    mapping_id SERIAL PRIMARY KEY,
    offering_id INTEGER NOT NULL REFERENCES course_offering(offering_id) ON DELETE CASCADE,
    round_name VARCHAR(30) NOT NULL,
    tutor_usn VARCHAR(20) NOT NULL REFERENCES student(usn) ON DELETE RESTRICT,
    tutee_usn VARCHAR(20) NOT NULL REFERENCES student(usn) ON DELETE RESTRICT,
    status VARCHAR(15) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Finalized')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    finalized_at TIMESTAMP,
    CHECK (tutor_usn <> tutee_usn)
);

-- 5. Tutoring Session
CREATE TABLE IF NOT EXISTS tutoring_session (
    session_id SERIAL PRIMARY KEY,
    mapping_id INTEGER NOT NULL REFERENCES tutor_tutee_mapping(mapping_id) ON DELETE CASCADE,
    session_date DATE NOT NULL,
    session_time TIME,
    topic_covered VARCHAR(255),
    status VARCHAR(15) NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed')),
    photo_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Student Bank Details
CREATE TABLE IF NOT EXISTS student_bank_details (
    usn VARCHAR(20) PRIMARY KEY REFERENCES student(usn) ON DELETE CASCADE,
    account_holder_name VARCHAR(120) NOT NULL,
    bank_name VARCHAR(120) NOT NULL,
    account_number VARCHAR(30) NOT NULL,
    ifsc_code VARCHAR(15) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Tutor Payment
CREATE TABLE IF NOT EXISTS tutor_payment (
    payment_id SERIAL PRIMARY KEY,
    tutor_usn VARCHAR(20) NOT NULL REFERENCES student(usn) ON DELETE RESTRICT,
    sem SMALLINT NOT NULL CHECK (sem BETWEEN 1 AND 8),
    total_sessions_taken INTEGER NOT NULL DEFAULT 0 CHECK (total_sessions_taken >= 0),
    amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
    payment_made BOOLEAN NOT NULL DEFAULT FALSE,
    paid_at TIMESTAMP,
    UNIQUE (tutor_usn, sem)
);