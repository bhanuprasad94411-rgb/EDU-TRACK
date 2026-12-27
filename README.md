# EduTrack — AI-Powered Student Learning and Performance Analytics Platform

A full-stack MERN web application designed for the **DIGIT IT** technical assignment. EduTrack provides three role-based portals (**Admin**, **Instructor**, **Student**), request-based course enrollment with instructor approval, AI-assisted MCQ generation (**Google Gemini 3.8 Flash**) with mandatory human-in-the-loop review, scheduled & proctored online assessments (auto full-screen + local webcam face monitoring), automatic grading with gated result release, live MongoDB analytics dashboards, CSV reporting, and targeted `< 50%` subtopic learning recommendations.

## Live Deployment & Repository
- **Frontend (Vercel):** https://edu-track-indol.vercel.app/
- **Backend (Render):** https://edu-track-backend-eh4k.onrender.com
- **Health Check:** https://edu-track-backend-eh4k.onrender.com/api/health
- **GitHub Repository:** https://github.com/bhanuprasad94411-rgb/EDU-TRACK

---

## Table of Contents
1. [Problem Statement & Objectives](#problem-statement--objectives)
2. [Key Features](#key-features)
3. [Technology Stack](#technology-stack)
4. [System Architecture & Folder Structure](#system-architecture--folder-structure)
5. [Database Design](#database-design)
6. [Getting Started (Local Setup)](#getting-started-local-setup)
7. [Environment Variables](#environment-variables)
8. [Test Credentials](#test-credentials)
9. [AI Integration & Fallback Strategy](#ai-integration--fallback-strategy)
10. [API Documentation](#api-documentation)
11. [Requirement Completion Checklist](#requirement-completion-checklist)
12. [AI Usage Declaration](#ai-usage-declaration)
13. [Deployment Guide & Known Limitations](#deployment-guide--known-limitations)
14. [Submission Details](#submission-details)

---

## Problem Statement & Objectives
Traditional LMS platforms track completion without closing the feedback loop between assessment integrity, performance tracking, and targeted revision. **EduTrack** solves this by:
- Enabling instructors to generate 4-option MCQs with AI (optionally grounded in uploaded PDF notes) while enforcing **mandatory draft → instructor approval** before publishing.
- Running secure, distraction-free timed assessments with **opening/closing schedules**, **server-authoritative timers**, **auto full-screen**, **local MediaPipe face proctoring**, and **3-violation auto-submit**.
- Keeping marks, pass/fail status, topic breakdowns, and answer keys **hidden until the instructor releases results**.
- Automatically recommending **only the specific weak topic/subtopic materials** whenever a student scores **below 50%**.

---

## Key Features

### 1. Authentication, Security & Profile
- JWT authentication, `bcryptjs` password hashing (with backward-compatible hash field support), persistent sessions, and strict role-based access control (`admin`, `instructor`, `student`).
- Profile management with **profile photo upload** (`JPG/PNG/WEBP`, max 5 MB), **GitHub URL**, **LinkedIn URL**, department, phone, bio, and password change.

### 2. Admin Module
- Live platform KPIs calculated directly from MongoDB (students, instructors, courses, assessments, submissions, average score, pass rate, and recent activity feed).
- Interactive Recharts dashboards (course enrollment & average score bar chart, pass/fail donut chart, instructor activity table).
- Student & Instructor CRUD with **activate/deactivate**, **search**, **filter**, **sort**, and **server-side pagination**.
- Course CRUD with instructor assignment, status toggle, and direct student enrollment management.
- One-click **CSV report exports** (`students`, `courses`, `topics`).

### 3. Instructor Module
- Overview dashboard with live metrics, weak-topic alerts (`< 50%`), and a **Course Approval Requests** inbox showing pending enrollment requests for the instructor's assigned courses (one-click **Approve / Reject**).
- Course & ordered topic/subtopic management with live pending request badges.
- **Learning Materials** manager (PDF upload up to 15 MB with server-side `pdf-parse` text extraction, video links, external guides) sorted strictly by **course → topic order → subtopic order**.
- **AI Question Studio:** Generate 4-option MCQs by course, topic, subtopic, difficulty, count (1–15), and optional material context; review, edit, regenerate, approve, reject, or delete individually or via the **Bulk Actions dropdown** (`Approve All` / `Reject All` / `Delete All`).
- **Assessments Management:** Assemble **instructor-approved questions only**, edit existing draft assessments to attach questions, configure optional **Opening & Closing Date/Time windows**, publish/unpublish, inspect submissions, and toggle **Answer Visibility (`Hidden` / `Released`)**.
- Analytics & student ranking with CSV exports.

### 4. Student Module
- Personalized dashboard with enrolled courses, available assessments, average score, Recharts score trend line, learning progress bars, and active weak-topic alerts.
- **Available Courses Catalog:** Browse all active courses under **All Courses / Enrolled / Pending** tabs, click **Request Enrollment** to notify the assigned instructor, and unlock full course content once approved.
- **Scheduled Assessments:** Live **`Upcoming`**, **`Open Now`**, **`Closing Soon`**, and **`Window Closed`** badges.
- **Proctored Exam Runner:**
  - Mandatory **Pre-Exam Face Verification Check** before the exam can start.
  - **Automatic full-screen mode** on a **distraction-free route** (no sidebar or topbar).
  - **Live webcam face & head-movement monitoring** (`@mediapipe/tasks-vision`, runs 100% locally in the browser — no video uploaded or stored).
  - **Shared 3-violation auto-submit** across missing face, multiple faces, head turned away, exiting full-screen, tab switch, and window blur.
  - Server-synced countdown timer surviving page refresh, capped at the exam's closing time (`expiresAt = min(startedAt + duration, availableUntil)`).
  - Duplicate submission prevention (unique compound DB index + HTTP `409`).
- **Gated Results & Review:** Students see **Pending Instructor Release** immediately after submitting; marks, pass/fail status, topic breakdown, and answer key appear only after the instructor releases results.
- **Targeted `< 50%` Recommendations:** Pinpoints the exact weak topic/subtopic missed and recommends only matching learning materials, with a **Topic filter dropdown**, viewed tracking, and auto-resolution once performance improves to `>= 50%`.

---

## Technology Stack
| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, React Router DOM 7, Axios, Context API, CSS3 (responsive desktop & mobile), Recharts, Lucide React |
| **Proctoring (Client)** | `@mediapipe/tasks-vision` (`FaceLandmarker`, 100% local in-browser inference) |
| **Backend** | Node.js, Express.js 4, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `multer`, `pdf-parse`, `helmet`, `cors`, `morgan` |
| **Database** | MongoDB Atlas + Mongoose ODM (11 collections with references, unique compound indexes & text indexes) |
| **AI Integration** | Google Gemini API (`gemini-3.8-flash` → `gemini-2.5-flash` fallback) / OpenAI API + built-in smart template fallback |
| **Deployment** | Frontend: Vercel (`vercel.json` SPA rewrites) · Backend: Render · DB: MongoDB Atlas · VCS: GitHub |

---

## System Architecture & Folder Structure
```text
EDU-TRACK/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── server.js                   # Render entry shim -> ./src/server.js
│   ├── uploads/                    # Uploaded PDFs & profile avatars (gitignored)
│   └── src/
│       ├── config/db.js            # MongoDB Atlas / local connection
│       ├── models/                 # 11 Mongoose schemas
│       ├── middleware/             # auth (JWT + RBAC), errorHandler, upload (PDF & avatar), validate
│       ├── controllers/            # Route handlers
│       ├── routes/                 # Express REST routers
│       ├── services/               # aiService, gradingService, recommendationService
│       ├── utils/                  # seed.js, activityLogger.js, csv.js
│       ├── app.js                  # Express app, Helmet, CORS allowlist & routes
│       └── server.js               # Server entry point
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vercel.json                 # SPA rewrite rules for React Router on Vercel
    ├── vite.config.js              # Dev proxy to backend :5000
    ├── public/
    │   └── edutrack-logo.jpg
    └── src/
        ├── api/client.js           # Axios instance + JWT interceptor + auto /api suffix
        ├── context/                # AuthContext, memoized ToastContext
        ├── components/             # ProtectedRoute, UI primitives, CameraProctor
        ├── layouts/                # Responsive DashboardLayout
        ├── pages/
        │   ├── auth/               # LoginPage, RegisterPage
        │   ├── admin/              # AdminDashboard, ManageUsersPage, AdminCoursesPage, AdminAnalyticsPage
        │   ├── instructor/         # InstructorDashboard, Courses, Materials, AIQuestionGenerator, Assessments, Analytics
        │   ├── student/            # StudentDashboard, Courses, CourseDetail, Assessments, Runner, Results, ResultDetail, Recommendations, Analytics
        │   └── shared/             # ProfilePage (photo, GitHub, LinkedIn, password)
        ├── styles/global.css
        ├── App.jsx
        └── main.jsx
```

---

## Database Design
All 11 Mongoose models live in `backend/src/models/`:
1. **User** — `name`, `email` (unique), `passwordHash` (and legacy `password`), `role`, `isActive`, `department`, `studentId`, `bio`, `phone`, `avatarUrl`, `githubUrl`, `linkedinUrl`, `lastLoginAt`
2. **Course** — `title`, `code` (unique), `description`, `category`, `difficulty`, `instructor` (ref User), `isActive`, `thumbnailColor`, `createdBy`
3. **Enrollment** — `student` + `course` (unique compound index), `status` (`pending | approved | rejected`, default `approved`), `requestedAt`, `reviewedAt`, `reviewedBy`, `completedMaterials[]`, `progressPercent`, `enrolledAt`
4. **Topic** — `course` (ref Course), `title`, `description`, `order`, `subtopics[]`
5. **LearningMaterial** — `course`, `topic`, `subtopic`, `title`, `description`, `type` (`pdf | video | link`), `fileUrl`, `externalUrl`, `extractedText` (`select: false`), `views`
6. **Question** — `course`, `topic`, `subtopic`, `questionText`, `options[4]`, `correctAnswerIndex`, `explanation`, `difficulty`, `marks`, `source` (`manual | ai`), `sourceMaterial`, `status` (`draft | approved | rejected`), `aiProvider`, `approvedBy`
7. **Assessment** — `title`, `course`, `topic`, `durationMinutes`, `totalMarks`, `passingMarks`, `questionCount`, `difficulty`, `questions[]`, `status` (`draft | published | archived`), `resultsReleased`, `availableFrom`, `availableUntil`
8. **AssessmentAttempt** — `assessment` + `student` (unique compound index), `startedAt`, `expiresAt`, `submittedAt`, `status`, `autoSubmitted`, `answers[]`
9. **AssessmentResult** — `attempt` (unique), `assessment` + `student` (unique compound index), `course`, `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `totalMarks`, `obtainedMarks`, `passingMarks`, `percentage`, `passed`, `topicBreakdown[]`, `answersDetail[]`
10. **Recommendation** — `student` + `topic` + `material` (unique compound index), `course`, `topicTitle`, `scorePercent`, `message`, `status` (`active | viewed | resolved`), `viewedAt`, `resolvedAt`
11. **Activity** — `user`, `role`, `action`, `entityType`, `entityId`, `description`, `metadata`

---

## Getting Started (Local Setup)

### Prerequisites
- Node.js 18+
- MongoDB running locally on `mongodb://127.0.0.1:27017` or a MongoDB Atlas URI

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env      # Update MONGODB_URI, JWT_SECRET & optional AI keys
npm run seed              # Optional: seeds demo accounts & sample data
npm run dev               # Runs on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev               # Runs on http://localhost:5173 (proxies /api to :5000)
```

---

## Environment Variables
### `backend/.env` (Local)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/edutrack
JWT_SECRET=replace_with_a_strong_random_secret_min_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Optional AI API credentials (uses smart fallback if unset)
AI_PROVIDER=auto            # gemini | openai | auto
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

### Render (Production Backend — Minimal Required)
```env
NODE_ENV=production
MONGODB_URI=your_mongodb_atlas_uri
JWT_SECRET=your_strong_random_secret
CLIENT_URL=https://edu-track-indol.vercel.app
GEMINI_API_KEY=your_gemini_api_key
```

### Vercel (Production Frontend)
```env
VITE_API_URL=https://edu-track-backend-eh4k.onrender.com/api
```

---

## Test Credentials
| Role | Name | Email | Password |
|------|------|-------|----------|
| **Admin** | S. Govind Rao | `govind@gmail.com` | `Govind@12345` |
| **Instructor** | S. Lakshmi | `lakshmi@gmail.com` | `Lakshmi@12345` |
| **Instructor** | Moksha | `moksha@gmail.com` | `moksha@12345` |
| **Student** | S.Ushasree | `ushasree19320@gmail.com` | `Usha@12345` |
| **Student** | S. AravindYadav | `sallaaravind3@gmail.com` | `Aravind@12345` |
| **Student** | S. Nandhu Yadav | `nandhu@gmail.com` | `nandhu@12345` |
| **Student** | S.Abhilash Yadav | `abhi@gmail.com` | `Abhi@12345` |

*(All data is fictional demonstration data.)*

---

## AI Integration & Fallback Strategy
- All AI requests execute strictly on the **backend** (`backend/src/services/aiService.js`). API keys are never exposed in frontend bundles.
- Calls **Google Gemini (`gemini-3.8-flash`)** first, retries **`gemini-2.5-flash`** automatically on HTTP `404`, and supports OpenAI when configured.
- If no API key is configured or the upstream AI service is unavailable, EduTrack gracefully falls back to a built-in topic- and keyword-aware smart template generator and shows a clear notice banner in the UI.
- **Every AI-generated question is saved with `status: "draft"`** and cannot be used in any assessment until an instructor explicitly approves it.

---

## API Documentation
| Group | Method & Endpoint | Access | Description |
|-------|-------------------|--------|-------------|
| Health | `GET /api/health` | Public | API & AI status |
| Auth | `POST /api/auth/register` | Public | Register student |
| Auth | `POST /api/auth/login` | Public | Login & receive JWT |
| Auth | `GET /api/auth/me` | Auth | Current user |
| Auth | `PUT /api/auth/profile` | Auth | Update profile, GitHub & LinkedIn URLs |
| Auth | `POST /api/auth/avatar` | Auth | Upload profile photo (`JPG/PNG/WEBP`, max 5 MB) |
| Auth | `PUT /api/auth/password` | Auth | Change password |
| Users | `GET /api/users` | Admin/Inst | Search, filter, sort, paginate users |
| Users | `POST/PUT/DELETE /api/users` | Admin | Manage students & instructors |
| Courses | `GET /api/courses`, `GET /api/courses/:id` | Auth | All active courses (students see status) & locked detail |
| Courses | `GET /api/courses/pending-requests` | Admin/Inst | Pending enrollment requests for assigned courses |
| Courses | `POST/PUT/DELETE /api/courses` | Admin/Inst | Manage courses |
| Courses | `POST /api/courses/:id/request-enrollment` | Student | Send enrollment request to assigned instructor |
| Courses | `PATCH /api/courses/:id/enroll/:studentId/review` | Admin/Inst | Approve or reject enrollment request |
| Courses | `POST /api/courses/:id/enroll` | Admin/Inst | Direct enrollment |
| Courses | `POST /api/courses/:id/materials/:materialId/progress` | Student | Toggle completion |
| Topics | `GET/POST/PUT/DELETE /api/topics` | Auth / Inst | Manage ordered topics & subtopics |
| Materials | `GET/POST/PUT/DELETE /api/materials` | Auth / Inst | Ordered materials + PDF uploads (`multipart/form-data`) |
| Questions | `GET/POST/PUT/DELETE /api/questions` | Admin/Inst | Question bank CRUD |
| Questions | `POST /api/questions/generate-ai` | Admin/Inst | Generate draft AI MCQs |
| Questions | `POST /api/questions/:id/regenerate` | Admin/Inst | Regenerate single question |
| Questions | `PATCH /api/questions/:id/approve` | Admin/Inst | Approve/reject single question |
| Questions | `PATCH /api/questions/bulk-status` | Admin/Inst | Bulk approve / reject / draft |
| Questions | `POST /api/questions/bulk-delete` | Admin/Inst | Bulk delete selected questions |
| Assessments | `GET/POST/PUT/DELETE /api/assessments` | Auth / Inst | Manage assessments & open/close window |
| Assessments | `PATCH /api/assessments/:id/publish` | Admin/Inst | Publish / unpublish (approved questions only) |
| Assessments | `PATCH /api/assessments/:id/release-results` | Admin/Inst | Toggle marks & answer key visibility |
| Assessments | `POST /api/assessments/:id/start` | Student | Start/resume attempt (window enforced, timer capped, no answers) |
| Assessments | `PUT /api/assessments/:id/attempt/progress` | Student | Auto-save selected option |
| Assessments | `POST /api/assessments/:id/submit` | Student | Idempotent auto-grade & prevent duplicates |
| Results | `GET /api/assessments/results/my` | Student | Result history (marks hidden until released) |
| Results | `GET /api/assessments/results/:resultId` | Auth | Result report (gated marks, breakdown & answer key) |
| Recommendations | `GET /api/recommendations` | Student | Targeted `< 50%` weak-subtopic recs (filterable) |
| Recommendations | `PATCH /api/recommendations/:id/view` | Student | Mark recommendation viewed |
| Analytics | `GET /api/analytics/admin\|instructor\|student` | Role | Live MongoDB aggregations |
| Reports | `GET /api/analytics/reports/export?type=students\|courses\|topics` | Admin/Inst | CSV download |

---

## Requirement Completion Checklist
- [x] Three roles (Admin, Instructor, Student) with JWT + bcrypt + RBAC
- [x] Session persistence & profile management (avatar upload, GitHub & LinkedIn URLs, password)
- [x] Admin CRUD for students, instructors, and courses + enrollments
- [x] Request-based course enrollment (`All / Enrolled / Pending`) with assigned instructor approval inbox
- [x] Ordered course topics, subtopics & learning materials (PDF upload with `pdf-parse` + videos + links)
  - Java Programming (`JP001`): **7 topics, 61 ordered materials**
  - Python Programming (`PY001`): **8 topics, 28 ordered materials**
- [x] Dedicated AI Question Studio (`gemini-3.8-flash` + fallback), draft-only gate & **Bulk Actions** (`Approve All / Reject All / Delete All`)
- [x] Assessment builder with **Edit** support, approved-only question pool, **Opening/Closing Date-Time window**, and server-side `expiresAt` cap
- [x] Distraction-free auto full-screen exam runner (no sidebar/topbar) with **Pre-Exam Face Check**, **live MediaPipe camera face/head-movement proctoring**, and **3-violation auto-submit**
- [x] Duplicate submission prevention (unique compound DB index + `409` check)
- [x] Automatic backend grading & **result-release gating** (marks, status & answer key hidden until released)
- [x] Recharts analytics dashboards powered by live MongoDB data
- [x] Pinpoint `< 50%` weak-subtopic personalized recommendations with topic filter & viewed/resolved tracking
- [x] Search, filtering, sorting, pagination & CSV report exports
- [x] Responsive desktop/tablet/mobile UI & live Vercel/Render/Atlas deployment

---

## AI Usage Declaration
- External AI integration (`GEMINI_API_KEY` / `OPENAI_API_KEY`) runs strictly on the backend to generate draft MCQs for mandatory instructor review.
- A built-in deterministic fallback generator ensures the platform remains demonstrable offline or when external AI quotas are unavailable.
- Client-side face and head-pose detection uses MediaPipe (`@mediapipe/tasks-vision`) locally in the browser; no camera frames are recorded or uploaded.

---

## Deployment Guide & Known Limitations
- **Backend:** Deploy `backend/` on Render as a Web Service (`npm start`), configure `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and optional `GEMINI_API_KEY`. Allow `0.0.0.0/0` in MongoDB Atlas Network Access.
- **Frontend:** Deploy `frontend/` on Vercel (`npm run build`, output dir `dist`, root dir `frontend`), configure `VITE_API_URL`.
- **Database:** MongoDB Atlas M0 cluster.
- **Known Limitations:**
  - Render's free tier may sleep after inactivity, adding a ~15–30s cold-start delay on the first API request.
  - Uploaded PDFs and profile photos are stored on the local backend filesystem (`backend/uploads/`); for persistent file storage across ephemeral cloud redeploys, swap Multer storage to AWS S3 or Cloudinary.
  - The current `frontend/public/edutrack-logo.jpg` is a placeholder image and can be swapped with a custom brand logo anytime.

---

## Submission Details
- **Live Frontend (Vercel):** https://edu-track-indol.vercel.app/
- **Live Backend (Render):** https://edu-track-backend-eh4k.onrender.com
- **GitHub Repository:** https://github.com/bhanuprasad94411-rgb/EDU-TRACK
- **Demonstration Video (9m 42s, audio narration):** `<Paste Public Google Drive / YouTube Link Here>`
