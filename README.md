# Peer Tutoring Session Management System

A full-stack web application built with **React.js**, **Node.js (Express)**, and **PostgreSQL** to manage college peer tutoring programs across students, subject faculty, and the Department Peer Tutoring In-Charge.

---

## Project Structure

```text
peer-tutoring/
 ├── backend/
 │    ├── server.js          # Express REST API & file upload endpoints
 │    ├── package.json
 │    └── .env               # Local environment variables (not committed)
 ├── database/
 │    ├── schema.sql         # PostgreSQL table definitions & constraints
 │    ├── seed.sql           # Sample seed data (10 rows per table)
 │    └── README.md          # Quick database setup notes
 ├── frontend/               # React.js application (Vite)
 └── README.md               # Project overview & setup guide
```

---

## Key Features & Roles

### 1. Student
- View finalized tutor-tutee pairings across enrolled subjects (acting as a tutor in one subject and/or a tutee in another).
- View upcoming scheduled sessions and completed session history.
- Schedule new tutoring sessions and upload session proof photos (`.jpg`, `.png`, `.webp`, up to 5 MB).
- Submit and update bank account details for tutor honorarium disbursements.

### 2. Subject Faculty
- Select semester, section, and course offering.
- Upload an internal assessment marks `.csv` file (no permanent marks table stored in the database) with tutor and tutee cutoff thresholds to randomly generate `Draft` tutor-tutee pairs.
- Review and edit/swap `Draft` pairs before clicking **Finalize** to publish them to students.
- View completed sessions and inspect uploaded session proof photos.

### 3. Department Peer Tutoring In-Charge
- View a consolidated semester-wide report across all subjects, sections, and tutors.
- Track completed/scheduled session counts alongside student bank details.
- Sync tutor payout calculations based on a per-session rate and mark payments as `Paid` or `Unpaid`.

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended)
- **PostgreSQL** (v14+ recommended)

---

### Step 1: Database Setup
1. Create a PostgreSQL database:
   ```bash
   createdb peer_tutoring_db
   ```
2. Run the schema and seed scripts:
   ```bash
   psql -d peer_tutoring_db -f database/schema.sql
   psql -d peer_tutoring_db -f database/seed.sql
   ```

---

### Step 2: Backend Setup
1. Navigate to the `backend` folder and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create a `.env` file inside `backend/`:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/peer_tutoring_db
   ```
3. Start the backend server:
   ```bash
   npm run dev
   ```
   The API will run at `http://localhost:5000`.

---

### Step 3: Frontend Setup
1. Navigate to the `frontend` folder, install dependencies, and start the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## Core API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check API & PostgreSQL connection |
| `POST` | `/api/auth/login` | Login lookup (`student`, `faculty`, or `incharge`) |
| `GET` | `/api/student/:usn/dashboard` | Fetch finalized pairings & sessions for a student |
| `GET` / `PUT` | `/api/student/:usn/bank` | Fetch or update student bank details |
| `POST` | `/api/sessions` | Schedule a new tutoring session |
| `POST` | `/api/sessions/:sessionId/photo` | Upload session photo proof & mark completed |
| `GET` | `/api/faculty/:facultyId/courses` | List course offerings handled by a faculty member |
| `POST` | `/api/mappings/generate` | Upload CSV marks to generate `Draft` pairs |
| `GET` | `/api/offerings/:offeringId/mappings` | View mappings & session photos for a course |
| `PATCH` | `/api/mappings/:mappingId` | Swap tutor/tutee in a `Draft` pair |
| `POST` | `/api/mappings/finalize` | Finalize all `Draft` pairs for an offering & round |
| `GET` | `/api/incharge/summary?sem=3` | Consolidated semester summary, bank & payment info |
| `POST` | `/api/incharge/payments/sync` | Calculate & sync tutor payment totals for a semester |
| `PATCH` | `/api/incharge/payments/:paymentId` | Toggle payment status (`payment_made`) |

---

## Sample Seed Credentials
- **Student:** `4VV24CI001` / `hash_stu_01`
- **Subject Faculty:** `EMP201` / `hash_fac_01`
- **Dept Peer Tutoring In-Charge:** `EMP210` / `hash_fac_10`