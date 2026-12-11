import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";
import multer from "multer";
import { parse } from "csv-parse/sync";
import XLSX from "xlsx";
import fs from "fs";
import path from "path";

dotenv.config();
const { Pool } = pg;

const app = express();
app.use(cors());
app.use(express.json());

// Serve uploaded session photos publicly so frontend/faculty/in-charge can view them
const sessionUploadsDir = path.resolve("uploads/sessions");
fs.mkdirSync(sessionUploadsDir, { recursive: true });
app.use("/uploads/sessions", express.static(sessionUploadsDir));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Memory upload for marks CSV or Excel files (no permanent marks table)
const csvUpload = multer({ storage: multer.memoryStorage() });

// Disk upload for session proof photos
const photoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, sessionUploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || ".jpg";
    cb(null, `session_${Date.now()}${ext}`);
  },
});

const photoUpload = multer({
  storage: photoStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limit
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, and WEBP images are allowed"));
    }
  },
});

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 1. Root & Health Check
app.get("/", (_req, res) => {
  res.json({ message: "Peer Tutoring API is running" });
});

app.get("/api/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({ status: "ok", dbTime: result.rows[0].now });
  } catch (err) {
    console.error("Health check error:", err);
    res.status(500).json({ error: "Database connection failed" });
  }
});

// 2. Role Lookup / Login Check (Student vs Faculty vs Dept In-Charge)
app.post("/api/auth/login", async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: "Identifier and password are required" });
  }

  try {
    const stuRes = await pool.query(
      `SELECT student_id, usn, name, mail_id, dept, sem, batch, section, password_hash
       FROM student
       WHERE UPPER(usn) = UPPER($1) OR LOWER(mail_id) = LOWER($1)`,
      [identifier.trim()]
    );

    if (stuRes.rows.length > 0) {
      const stu = stuRes.rows[0];
      if (stu.password_hash !== password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      const { password_hash, ...safeStudent } = stu;
      return res.json({ role: "student", user: safeStudent });
    }

    const facRes = await pool.query(
      `SELECT faculty_id, emp_code, name, mail_id, dept, is_peer_tutoring_incharge, password_hash
       FROM faculty
       WHERE UPPER(emp_code) = UPPER($1) OR LOWER(mail_id) = LOWER($1)`,
      [identifier.trim()]
    );

    if (facRes.rows.length > 0) {
      const fac = facRes.rows[0];
      if (fac.password_hash !== password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      const { password_hash, ...safeFaculty } = fac;
      return res.json({
        role: fac.is_peer_tutoring_incharge ? "incharge" : "faculty",
        user: safeFaculty,
      });
    }

    return res.status(404).json({ error: "User not found" });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

// 3. Student: Get Finalized Mappings (as tutor or tutee across subjects) & Sessions
app.get("/api/student/:usn/dashboard", async (req, res) => {
  const usn = req.params.usn.trim().toUpperCase();
  try {
    const mappingsQuery = `
      SELECT
        m.mapping_id,
        m.round_name,
        m.status,
        m.tutor_usn,
        tut.name AS tutor_name,
        m.tutee_usn,
        tee.name AS tutee_name,
        co.offering_id,
        co.course_code,
        co.course_name,
        co.sem,
        co.section,
        CASE
          WHEN m.tutor_usn = $1 THEN 'Tutor'
          ELSE 'Tutee'
        END AS my_role
      FROM tutor_tutee_mapping m
      JOIN course_offering co ON m.offering_id = co.offering_id
      JOIN student tut ON m.tutor_usn = tut.usn
      JOIN student tee ON m.tutee_usn = tee.usn
      WHERE m.status = 'Finalized'
        AND (m.tutor_usn = $1 OR m.tutee_usn = $1)
      ORDER BY co.sem DESC, co.course_code, m.mapping_id DESC
    `;
    const { rows: mappings } = await pool.query(mappingsQuery, [usn]);

    const sessionsQuery = `
      SELECT
        ts.session_id,
        ts.mapping_id,
        ts.session_date,
        ts.session_time,
        ts.topic_covered,
        ts.status,
        ts.photo_url,
        m.tutor_usn,
        m.tutee_usn,
        co.course_code,
        co.course_name,
        co.sem,
        co.section
      FROM tutoring_session ts
      JOIN tutor_tutee_mapping m ON ts.mapping_id = m.mapping_id
      JOIN course_offering co ON m.offering_id = co.offering_id
      WHERE m.status = 'Finalized'
        AND (m.tutor_usn = $1 OR m.tutee_usn = $1)
      ORDER BY ts.session_date DESC, ts.session_time DESC NULLS LAST
    `;
    const { rows: sessions } = await pool.query(sessionsQuery, [usn]);

    res.json({
      usn,
      finalizedMappings: mappings,
      scheduledSessions: sessions.filter((s) => s.status === "Scheduled"),
      sessionHistory: sessions.filter((s) => s.status === "Completed"),
    });
  } catch (err) {
    console.error("Student dashboard error:", err);
    res.status(500).json({ error: "Failed to load student dashboard" });
  }
});

// 4. Student: Get or Save Bank Details
app.get("/api/student/:usn/bank", async (req, res) => {
  const usn = req.params.usn.trim().toUpperCase();
  try {
    const { rows } = await pool.query(
      `SELECT usn, account_holder_name, bank_name, account_number, ifsc_code, updated_at
       FROM student_bank_details
       WHERE usn = $1`,
      [usn]
    );
    res.json(rows[0] || null);
  } catch (err) {
    console.error("Fetch bank details error:", err);
    res.status(500).json({ error: "Failed to fetch bank details" });
  }
});

app.put("/api/student/:usn/bank", async (req, res) => {
  const usn = req.params.usn.trim().toUpperCase();
  const { account_holder_name, bank_name, account_number, ifsc_code } = req.body;

  if (!account_holder_name || !bank_name || !account_number || !ifsc_code) {
    return res.status(400).json({ error: "All bank fields are required" });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO student_bank_details (usn, account_holder_name, bank_name, account_number, ifsc_code, updated_at)
       VALUES ($1, $2, $3, $4, UPPER($5), CURRENT_TIMESTAMP)
       ON CONFLICT (usn) DO UPDATE SET
         account_holder_name = EXCLUDED.account_holder_name,
         bank_name = EXCLUDED.bank_name,
         account_number = EXCLUDED.account_number,
         ifsc_code = EXCLUDED.ifsc_code,
         updated_at = CURRENT_TIMESTAMP
       RETURNING usn, account_holder_name, bank_name, account_number, ifsc_code, updated_at`,
      [usn, account_holder_name.trim(), bank_name.trim(), account_number.trim(), ifsc_code.trim()]
    );
    res.json({ message: "Bank details saved", bankDetails: rows[0] });
  } catch (err) {
    console.error("Save bank details error:", err);
    res.status(500).json({ error: "Failed to save bank details" });
  }
});

// 5. Session: Create Session & Upload Session Photo
app.post("/api/sessions", async (req, res) => {
  const { mapping_id, session_date, session_time, topic_covered, status } = req.body;
  if (!mapping_id || !session_date) {
    return res.status(400).json({ error: "mapping_id and session_date are required" });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO tutoring_session (mapping_id, session_date, session_time, topic_covered, status)
       VALUES ($1, $2, $3, $4, COALESCE($5, 'Scheduled'))
       RETURNING *`,
      [
        Number(mapping_id),
        session_date,
        session_time || null,
        topic_covered || null,
        status || "Scheduled",
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error("Create session error:", err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

app.post("/api/sessions/:sessionId/photo", photoUpload.single("photo"), async (req, res) => {
  const { sessionId } = req.params;
  if (!req.file) {
    return res.status(400).json({ error: "Photo file is required" });
  }

  const photoUrl = `/uploads/sessions/${req.file.filename}`;
  try {
    const { rows } = await pool.query(
      `UPDATE tutoring_session
       SET photo_url = $1, status = 'Completed'
       WHERE session_id = $2
       RETURNING *`,
      [photoUrl, Number(sessionId)]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Session not found" });
    }
    res.json({ message: "Photo uploaded", session: rows[0] });
  } catch (err) {
    console.error("Photo upload error:", err);
    res.status(500).json({ error: "Failed to upload session photo" });
  }
});

// 6. Faculty: Get Courses Handled by Faculty
app.get("/api/faculty/:facultyId/courses", async (req, res) => {
  const { facultyId } = req.params;
  try {
    const { rows } = await pool.query(
      `SELECT offering_id, course_code, course_name, sem, section
       FROM course_offering
       WHERE handling_faculty_id = $1
       ORDER BY sem, section, course_code`,
      [Number(facultyId)]
    );
    res.json(rows);
  } catch (err) {
    console.error("Faculty courses error:", err);
    res.status(500).json({ error: "Failed to fetch courses" });
  }
});

// 7. Faculty: Upload CSV or Excel Marks -> Generate 'Draft' Random Mappings (No Marks Table)
app.post("/api/mappings/generate", csvUpload.single("marksFile"), async (req, res) => {
  const { offering_id, round_name, tutor_cutoff, tutee_cutoff } = req.body;
  const tutorMin = Number(tutor_cutoff);
  const tuteeMax = Number(tutee_cutoff);

  if (
    !req.file ||
    !offering_id ||
    !round_name ||
    Number.isNaN(tutorMin) ||
    Number.isNaN(tuteeMax)
  ) {
    return res.status(400).json({
      error: "marksFile, offering_id, round_name, tutor_cutoff, and tutee_cutoff are required",
    });
  }

  try {
    const fileName = (req.file.originalname || "").toLowerCase();
    const isExcel = fileName.endsWith(".xlsx") || fileName.endsWith(".xls");

    let records = [];

    if (isExcel) {
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      records = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    } else {
      // Strip UTF-8 BOM and unwrap full-line quotes like "USN,Marks"
      const csvText = req.file.buffer
        .toString("utf-8")
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((line) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
            return trimmed.slice(1, -1).replace(/""/g, '"');
          }
          return line;
        })
        .join("\n");

      records = parse(csvText, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    }

    const normalizedRows = [];
    for (const row of records) {
      const cleanRow = {};
      for (const [k, v] of Object.entries(row)) {
        cleanRow[String(k).trim().toLowerCase()] = String(v ?? "").trim();
      }
      const usn = (cleanRow.usn || "").toUpperCase();
      const marks = Number(cleanRow.marks ?? cleanRow.score);
      if (usn && !Number.isNaN(marks)) {
        normalizedRows.push({ usn, marks });
      }
    }

    if (normalizedRows.length === 0) {
      return res.status(400).json({
        error: "No valid USN and Marks rows found. Make sure columns are USN and Marks.",
      });
    }

    const offeringRes = await pool.query(
      "SELECT sem, section FROM course_offering WHERE offering_id = $1",
      [Number(offering_id)]
    );
    if (offeringRes.rows.length === 0) {
      return res.status(404).json({ error: "Course offering not found" });
    }
    const { sem, section } = offeringRes.rows[0];

    const validStudentsRes = await pool.query(
      "SELECT usn FROM student WHERE sem = $1 AND section = $2",
      [sem, section]
    );
    const validUsnSet = new Set(validStudentsRes.rows.map((s) => s.usn.toUpperCase()));

    const tutors = [];
    const tutees = [];

    for (const { usn, marks } of normalizedRows) {
      if (!validUsnSet.has(usn)) continue;

      if (marks >= tutorMin) {
        tutors.push(usn);
      } else if (marks < tuteeMax) {
        tutees.push(usn);
      }
    }

    const shuffledTutors = shuffle(tutors);
    const shuffledTutees = shuffle(tutees);

    if (shuffledTutors.length === 0 || shuffledTutees.length === 0) {
      return res.status(400).json({
        error: `Insufficient tutors or tutees in Sem ${sem} Sec ${section} (${shuffledTutors.length} tutor(s) >= ${tutorMin}, ${shuffledTutees.length} tutee(s) < ${tuteeMax})`,
      });
    }

    // Clear previous unfinalized 'Draft' rows for this offering and round before regenerating
    await pool.query(
      `DELETE FROM tutor_tutee_mapping
       WHERE offering_id = $1 AND round_name = $2 AND status = 'Draft'`,
      [Number(offering_id), round_name.trim()]
    );

    const inserted = [];
    const seenPairs = new Set();

    const addPair = async (tutorUsn, tuteeUsn) => {
      if (tutorUsn === tuteeUsn) return;
      const key = `${tutorUsn}->${tuteeUsn}`;
      if (seenPairs.has(key)) return;
      seenPairs.add(key);

      const { rows } = await pool.query(
        `INSERT INTO tutor_tutee_mapping (offering_id, round_name, tutor_usn, tutee_usn, status)
         VALUES ($1, $2, $3, $4, 'Draft')
         RETURNING *`,
        [Number(offering_id), round_name.trim(), tutorUsn, tuteeUsn]
      );
      if (rows[0]) inserted.push(rows[0]);
    };

    for (let i = 0; i < shuffledTutors.length; i++) {
      await addPair(shuffledTutors[i], shuffledTutees[i % shuffledTutees.length]);
    }

    if (shuffledTutees.length > shuffledTutors.length) {
      for (let i = shuffledTutors.length; i < shuffledTutees.length; i++) {
        await addPair(shuffledTutors[i % shuffledTutors.length], shuffledTutees[i]);
      }
    }

    res.status(201).json({
      message: "Draft mappings generated",
      draftMappings: inserted,
    });
  } catch (err) {
    console.error("Generate mapping error:", err);
    res.status(500).json({ error: "Failed to generate mappings from marks file" });
  }
});

// 8. Faculty: View Mappings & Session Photos for a Course Offering
app.get("/api/offerings/:offeringId/mappings", async (req, res) => {
  const { offeringId } = req.params;
  try {
    const { rows } = await pool.query(
      `SELECT
         m.mapping_id,
         m.round_name,
         m.tutor_usn,
         tut.name AS tutor_name,
         m.tutee_usn,
         tee.name AS tutee_name,
         m.status,
         m.finalized_at,
         COALESCE(
           json_agg(
             json_build_object(
               'session_id', ts.session_id,
               'session_date', ts.session_date,
               'topic_covered', ts.topic_covered,
               'status', ts.status,
               'photo_url', ts.photo_url
             )
           ) FILTER (WHERE ts.session_id IS NOT NULL),
           '[]'
         ) AS sessions
       FROM tutor_tutee_mapping m
       JOIN student tut ON m.tutor_usn = tut.usn
       JOIN student tee ON m.tutee_usn = tee.usn
       LEFT JOIN tutoring_session ts ON ts.mapping_id = m.mapping_id
       WHERE m.offering_id = $1
       GROUP BY m.mapping_id, tut.name, tee.name
       ORDER BY m.mapping_id DESC`,
      [Number(offeringId)]
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch offering mappings error:", err);
    res.status(500).json({ error: "Failed to fetch offering mappings" });
  }
});

// 9. Faculty: Edit a Draft Pair (Swap Tutor or Tutee before Finalizing)
app.patch("/api/mappings/:mappingId", async (req, res) => {
  const { mappingId } = req.params;
  const { tutor_usn, tutee_usn } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE tutor_tutee_mapping
       SET tutor_usn = COALESCE(UPPER($1), tutor_usn),
           tutee_usn = COALESCE(UPPER($2), tutee_usn)
       WHERE mapping_id = $3 AND status = 'Draft'
       RETURNING *`,
      [tutor_usn || null, tutee_usn || null, Number(mappingId)]
    );
    if (rows.length === 0) {
      return res.status(400).json({ error: "Draft mapping not found or already finalized" });
    }
    res.json({ message: "Draft mapping updated", mapping: rows[0] });
  } catch (err) {
    console.error("Update mapping error:", err);
    res.status(500).json({ error: "Failed to update mapping" });
  }
});

// 10. Faculty: Finalize Mappings for an Offering & Round (Makes Them Visible to Students)
app.post("/api/mappings/finalize", async (req, res) => {
  const { offering_id, round_name } = req.body;
  if (!offering_id || !round_name) {
    return res.status(400).json({ error: "offering_id and round_name are required" });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE tutor_tutee_mapping
       SET status = 'Finalized', finalized_at = CURRENT_TIMESTAMP
       WHERE offering_id = $1 AND round_name = $2 AND status = 'Draft'
       RETURNING *`,
      [Number(offering_id), round_name.trim()]
    );
    res.json({ message: "Mappings finalized", count: rows.length, finalizedMappings: rows });
  } catch (err) {
    console.error("Finalize mapping error:", err);
    res.status(500).json({ error: "Failed to finalize mappings" });
  }
});

// 11. Dept Peer Tutoring In-Charge: Consolidated Semester Summary + Student Bank Details + Payment Info
app.get("/api/incharge/summary", async (req, res) => {
  const sem = Number(req.query.sem);
  if (!sem) {
    return res.status(400).json({ error: "Query parameter 'sem' is required" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
         co.sem,
         co.section,
         co.course_code,
         co.course_name,
         s.usn AS tutor_usn,
         s.name AS tutor_name,
         s.mail_id AS tutor_mail,
         s.phno AS tutor_phno,
         COUNT(ts.session_id) FILTER (WHERE ts.status = 'Completed') AS completed_sessions,
         COUNT(ts.session_id) FILTER (WHERE ts.status = 'Scheduled') AS scheduled_sessions,
         bd.account_holder_name,
         bd.bank_name,
         bd.account_number,
         bd.ifsc_code,
         tp.payment_id,
         tp.total_sessions_taken,
         tp.amount,
         tp.payment_made,
         tp.paid_at
       FROM tutor_tutee_mapping m
       JOIN course_offering co ON m.offering_id = co.offering_id
       JOIN student s ON m.tutor_usn = s.usn
       LEFT JOIN tutoring_session ts ON ts.mapping_id = m.mapping_id
       LEFT JOIN student_bank_details bd ON bd.usn = s.usn
       LEFT JOIN tutor_payment tp ON tp.tutor_usn = s.usn AND tp.sem = co.sem
       WHERE m.status = 'Finalized' AND co.sem = $1
       GROUP BY
         co.sem, co.section, co.course_code, co.course_name,
         s.usn, s.name, s.mail_id, s.phno,
         bd.account_holder_name, bd.bank_name, bd.account_number, bd.ifsc_code,
         tp.payment_id, tp.total_sessions_taken, tp.amount, tp.payment_made, tp.paid_at
       ORDER BY co.section, co.course_code, s.usn`,
      [sem]
    );
    res.json({ sem, records: rows });
  } catch (err) {
    console.error("In-charge summary error:", err);
    res.status(500).json({ error: "Failed to generate semester summary" });
  }
});

// 12. In-Charge: Sync/Save Tutor Payment Record for a Semester
app.post("/api/incharge/payments/sync", async (req, res) => {
  const { sem, rate_per_session } = req.body;
  if (!sem || rate_per_session === undefined) {
    return res.status(400).json({ error: "sem and rate_per_session are required" });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO tutor_payment (tutor_usn, sem, total_sessions_taken, amount)
       SELECT
         m.tutor_usn,
         co.sem,
         COUNT(ts.session_id) FILTER (WHERE ts.status = 'Completed') AS completed_count,
         COUNT(ts.session_id) FILTER (WHERE ts.status = 'Completed') * $2 AS total_amount
       FROM tutor_tutee_mapping m
       JOIN course_offering co ON m.offering_id = co.offering_id
       LEFT JOIN tutoring_session ts ON ts.mapping_id = m.mapping_id
       WHERE m.status = 'Finalized' AND co.sem = $1
       GROUP BY m.tutor_usn, co.sem
       ON CONFLICT (tutor_usn, sem) DO UPDATE SET
         total_sessions_taken = EXCLUDED.total_sessions_taken,
         amount = EXCLUDED.amount
       RETURNING *`,
      [Number(sem), Number(rate_per_session)]
    );

    res.json({ message: "Tutor payment records synced", payments: rows });
  } catch (err) {
    console.error("Sync tutor payment error:", err);
    res.status(500).json({ error: "Failed to sync tutor payments" });
  }
});

// 13. In-Charge: Mark a Tutor Payment as Paid / Unpaid
app.patch("/api/incharge/payments/:paymentId", async (req, res) => {
  const { paymentId } = req.params;
  const { payment_made } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE tutor_payment
       SET payment_made = $1,
           paid_at = CASE WHEN $1 = TRUE THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE payment_id = $2
       RETURNING *`,
      [Boolean(payment_made), Number(paymentId)]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Payment record not found" });
    }
    res.json({ message: "Payment status updated", payment: rows[0] });
  } catch (err) {
    console.error("Update payment status error:", err);
    res.status(500).json({ error: "Failed to update payment status" });
  }
});

// Multer error handler (for file size or image type rejections)
app.use((err, _req, res, _next) => {
  if (err) {
    return res.status(400).json({ error: err.message || "Upload error" });
  }
  res.status(500).json({ error: "Unexpected server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Peer Tutoring server running on http://localhost:${PORT}`);
});

// 14. Get All Course Offerings (with Handling Faculty Name)
app.get("/api/offerings", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         co.offering_id,
         co.course_code,
         co.course_name,
         co.sem,
         co.section,
         co.handling_faculty_id,
         f.name AS faculty_name
       FROM course_offering co
       LEFT JOIN faculty f ON co.handling_faculty_id = f.faculty_id
       ORDER BY co.sem, co.section, co.course_code`
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch offerings error:", err);
    res.status(500).json({ error: "Failed to load course offerings" });
  }
});