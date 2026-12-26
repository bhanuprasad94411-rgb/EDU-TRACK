# EduTrack — AI-Powered Student Learning and Performance Analytics Platform

A full-stack MERN web application designed for the **DIGIT IT** technical assignment. EduTrack provides three role-based portals (**Admin**, **Instructor**, **Student**), AI-assisted MCQ generation with mandatory instructor approval, server-verified timed assessments, automatic grading, live MongoDB analytics dashboards, CSV reporting, and personalized learning recommendations for topics scored below 50%.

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

---

## Problem Statement & Objectives
Traditional LMS platforms track completion without closing the feedback loop between assessment performance and targeted study material. **EduTrack** solves this by:
- Empowering instructors to generate 4-option MCQs with AI (and optionally ground them in uploaded PDFs) while enforcing **human-in-the-loop approval** before publishing.
- Running secure, tamper-resistant online assessments with **backend-authoritative timers** and **duplicate submission prevention**.
- Computing real-time performance analytics directly from MongoDB.
- Automatically recommending **topic-matched learning materials** whenever a student scores **below 50%** in any topic.

---

## Key Features
- **Authentication & RBAC:** JWT auth, bcrypt hashing, session persistence, profile/password management, protected routes, and strict role guards (`admin`, `instructor`, `student`).
- **Admin Module:** Live platform KPIs, pass/fail pie chart, course enrollment & score bar chart, activity feed, CRUD/activate/deactivate/search/filter/sort/paginate for Students & Instructors, Course CRUD with instructor assignment and student enrollment, and CSV report exports.
- **Instructor Module:** Assigned course & topic/subtopic management, PDF/video/link material management with PDF text extraction (`pdf-parse`), dedicated **AI Question Studio** (generate, edit, regenerate, approve, reject, delete), Assessment builder (only approved questions allowed), publish/unpublish toggle, result release control, submission viewer, topic accuracy & student ranking analytics.
- **Student Module:** Personalized dashboard, enrolled course viewer with material progress tracking, instructions modal, one-question-at-a-time assessment runner with palette, **server-synced countdown timer surviving page refresh**, auto-submit on expiry, automatic grading, gated answer review (hidden until instructor releases results), date-filtered result history, and **<50% weak-topic recommendations** with viewed/resolved tracking.

---

## Technology Stack
- **Frontend:** React 18, Vite 6, React Router DOM 7, Axios, Context API, CSS3 (responsive navy/white/purple SaaS design), Recharts, Lucide React
- **Backend:** Node.js, Express.js 4, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `multer`, `pdf-parse`, `helmet`, `cors`, `morgan`
- **Database:** MongoDB + Mongoose ODM (11 collections with references, unique compound indexes, and text indexes)
- **AI Integration:** Google Gemini API / OpenAI API (configurable via `AI_PROVIDER` env var) + deterministic smart template fallback

---

## System Architecture & Folder Structure
```text
c:\demo-digit\
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── uploads/                    # Uploaded PDFs (gitignored)
│   └── src/
│       ├── config/db.js            # MongoDB connection
│       ├── models/                 # 11 Mongoose schemas
│       ├── middleware/             # auth, errorHandler, upload, validate
│       ├── controllers/            # Route handlers
│       ├── routes/                 # Express REST routers
│       ├── services/               # aiService, gradingService, recommendationService
│       ├── utils/                  # seed.js, activityLogger.js, csv.js
│       ├── app.js                  # Express app wiring
│       └── server.js               # Entry point
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js              # Dev proxy to backend :5000
    └── src/
        ├── api/client.js           # Axios instance + JWT interceptor
        ├── context/                # AuthContext, ToastContext
        ├── components/             # ProtectedRoute, UI primitives
        ├── layouts/                # Responsive DashboardLayout
        ├── pages/
        │   ├── auth/               # LoginPage, RegisterPage
        │   ├── admin/              # AdminDashboard, ManageUsersPage, AdminCoursesPage, AdminAnalyticsPage
        │   ├── instructor/         # InstructorDashboard, Courses, Materials, AIQuestionGenerator, Assessments, Analytics
        │   ├── student/            # StudentDashboard, Courses, CourseDetail, Assessments, Runner, Results, ResultDetail, Recommendations, Analytics
        │   └── shared/             # ProfilePage
        ├── styles/global.css
        ├── App.jsx
        └── main.jsx
```

---

## Database Design
All 11 Mongoose models live in `backend/src/models/`:
1. **User** — `name`, `email` (unique), `passwordHash`, `role`, `isActive`, `department`, `studentId`, `bio`, `phone`, `lastLoginAt`
2. **Course** — `title`, `code` (unique), `description`, `category`, `difficulty`, `instructor` (ref User), `isActive`, `thumbnailColor`, `createdBy`
3. **Enrollment** — `student` + `course` (unique compound index), `completedMaterials[]`, `progressPercent`, `enrolledAt`
4. **Topic** — `course` (ref Course), `title`, `description`, `order`, `subtopics[]`
5. **LearningMaterial** — `course`, `topic`, `subtopic`, `title`, `description`, `type` (`pdf|video|link`), `fileUrl`, `externalUrl`, `extractedText` (select: false), `views`
6. **Question** — `course`, `topic`, `questionText`, `options[4]`, `correctAnswerIndex`, `explanation`, `difficulty`, `marks`, `source` (`manual|ai`), `status` (`draft|approved|rejected`), `aiProvider`, `approvedBy`
7. **Assessment** — `title`, `course`, `topic`, `durationMinutes`, `totalMarks`, `passingMarks`, `questionCount`, `difficulty`, `questions[]`, `status` (`draft|published|archived`), `resultsReleased`
8. **AssessmentAttempt** — `assessment` + `student` (unique compound index), `startedAt`, `expiresAt`, `submittedAt`, `status`, `autoSubmitted`, `answers[]`
9. **AssessmentResult** — `attempt` (unique), `assessment` + `student` (unique compound index), `course`, `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `totalMarks`, `obtainedMarks`, `passingMarks`, `percentage`, `passed`, `topicBreakdown[]`, `answersDetail[]`
10. **Recommendation** — `student` + `topic` + `material` (unique compound index), `course`, `topicTitle`, `scorePercent`, `message`, `status` (`active|viewed|resolved`), `viewedAt`, `resolvedAt`
11. **Activity** — `user`, `role`, `action`, `entityType`, `entityId`, `description`, `metadata`

---

## Getting Started (Local Setup)

### Prerequisites
- Node.js 18+
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env      # Update JWT_SECRET & optional AI keys
npm run seed              # Seeds demo users, courses, materials, results & recommendations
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
### `backend/.env`
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/edutrack
JWT_SECRET=replace_with_a_strong_random_secret_min_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

# Optional AI API credentials (uses smart fallback if unset)
AI_PROVIDER=auto          # gemini | openai | auto
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

### `frontend/.env` (for production deployment)
```env
VITE_API_URL=https://edu-track-backend-eh4k.onrender.com/api
```

---

## Test Credentials
| Role | Name | Email | Password |
|------|------|-------|----------|
| **Admin** | Dr. Kavita Nair | `admin@edutrack.demo` | `Admin@123` |
| **Instructor** | Prof. Arjun Mehta | `arjun.mehta@edutrack.demo` | `Instructor@123` |
| **Instructor** | Prof. Meera Iyer | `meera.iyer@edutrack.demo` | `Instructor@123` |
| **Student** | Aarav Sharma | `aarav.sharma@edutrack.demo` | `Student@123` |
| **Student** | Diya Patel | `diya.patel@edutrack.demo` | `Student@123` |
| **Student** | Rohan Verma | `rohan.verma@edutrack.demo` | `Student@123` |
| **Student** | Sneha Reddy | `sneha.reddy@edutrack.demo` | `Student@123` |
| **Student** | Vikram Joshi | `vikram.joshi@edutrack.demo` | `Student@123` |

*(All data is fictional demonstration data.)*

---

## AI Integration & Fallback Strategy
- All AI requests execute strictly on the **backend** (`backend/src/services/aiService.js`). API keys are never sent to the client.
- When `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured, EduTrack calls the respective API and validates the returned 4-option MCQ JSON array.
- If no key is set or the upstream AI service fails/times out, EduTrack gracefully falls back to an internal topic- and keyword-aware smart template generator and shows a clear notice banner in the UI.
- **Every AI-generated question is saved with `status: "draft"`** and cannot be attached to an assessment or seen by students until an instructor explicitly approves it.

---

## API Documentation
| Group | Method & Endpoint | Access | Description |
|-------|-------------------|--------|-------------|
| Health | `GET /api/health` | Public | API & AI status |
| Auth | `POST /api/auth/register` | Public | Register student |
| Auth | `POST /api/auth/login` | Public | Login & receive JWT |
| Auth | `GET /api/auth/me` | Auth | Current user |
| Auth | `PUT /api/auth/profile` | Auth | Update profile |
| Auth | `PUT /api/auth/password` | Auth | Change password |
| Users | `GET /api/users` | Admin/Inst | Search, filter, sort, paginate users |
| Users | `POST/PUT/DELETE /api/users` | Admin | Manage students & instructors |
| Courses | `GET /api/courses`, `GET /api/courses/:id` | Auth | Role-scoped course list & detail |
| Courses | `POST/PUT/DELETE /api/courses` | Admin/Inst | Manage courses |
| Courses | `POST /api/courses/:id/enroll` | Admin/Inst | Enroll student |
| Courses | `POST /api/courses/:id/materials/:materialId/progress` | Student | Toggle completion |
| Topics | `GET/POST/PUT/DELETE /api/topics` | Auth / Inst | Manage topics & subtopics |
| Materials | `GET/POST/PUT/DELETE /api/materials` | Auth / Inst | Upload PDFs (`multipart/form-data`) & links |
| Questions | `GET/POST/PUT/DELETE /api/questions` | Admin/Inst | Question bank CRUD |
| Questions | `POST /api/questions/generate-ai` | Admin/Inst | Generate draft AI MCQs |
| Questions | `POST /api/questions/:id/regenerate` | Admin/Inst | Regenerate single question |
| Questions | `PATCH /api/questions/:id/approve` | Admin/Inst | Approve/reject question |
| Assessments | `GET/POST/PUT/DELETE /api/assessments` | Auth / Inst | Manage assessments |
| Assessments | `PATCH /api/assessments/:id/publish` | Admin/Inst | Publish / unpublish |
| Assessments | `PATCH /api/assessments/:id/release-results` | Admin/Inst | Toggle answer visibility |
| Assessments | `POST /api/assessments/:id/start` | Student | Start/resume timed attempt (no answers exposed) |
| Assessments | `PUT /api/assessments/:id/attempt/progress` | Student | Auto-save selected option |
| Assessments | `POST /api/assessments/:id/submit` | Student | Auto-grade & prevent duplicates |
| Results | `GET /api/assessments/results/my` | Student | Result history with date filter |
| Results | `GET /api/assessments/results/:resultId` | Auth | Result report (gating answer review) |
| Recommendations | `GET /api/recommendations` | Student | Active/resolved <50% topic recs |
| Recommendations | `PATCH /api/recommendations/:id/view` | Student | Mark recommendation viewed |
| Analytics | `GET /api/analytics/admin|instructor|student` | Role | Live MongoDB aggregations |
| Reports | `GET /api/analytics/reports/export?type=students|courses|topics` | Admin/Inst | CSV download |

---

## Requirement Completion Checklist
- [x] Three roles (Admin, Instructor, Student) with JWT + bcrypt + RBAC
- [x] Session persistence & profile/password management
- [x] Admin CRUD for students, instructors, and courses + enrollments
- [x] Instructor course, topic/subtopic, and learning material management (PDF upload + links + videos)
- [x] Dedicated AI Question Studio with edit, regenerate, delete, and mandatory draft-to-approved workflow
- [x] Online assessment runner with one MCQ at a time, palette, prev/next, and server-synced timer surviving refresh
- [x] Duplicate submission prevention (unique compound DB index + 409 check)
- [x] Automatic backend grading and gated answer visibility (`resultsReleased`)
- [x] Recharts analytics dashboards powered by live MongoDB data
- [x] Mandatory `< 50%` topic-wise personalized recommendations with viewed/resolved tracking
- [x] Search, filtering, sorting, pagination, and CSV report exports
- [x] Responsive desktop/tablet/mobile UI
- [x] Fictional seed data & automated end-to-end API verification

---

## AI Usage Declaration
- External AI integration (`GEMINI_API_KEY` / `OPENAI_API_KEY`) is optional and runs strictly on the backend to generate draft MCQs for instructor review.
- An intelligent local fallback template generator ensures the platform remains fully demonstrable offline or without API keys.

---

## Deployment Guide & Known Limitations
- **Backend:** Deploy `backend/` on Render as a Web Service (`npm start`), configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and optional AI keys.
- **Frontend:** Deploy `frontend/` on Vercel or Render Static Site (`npm run build`, output dir `dist`), configure `VITE_API_URL`.
- **Database:** MongoDB Atlas M0 cluster.
- **Known Limitations:** Uploaded PDFs are stored on the local backend filesystem (`backend/uploads/`); for ephemeral cloud hosts like Render free tier, swap Multer storage to AWS S3 or Cloudinary for persistent file storage across redeploys.
