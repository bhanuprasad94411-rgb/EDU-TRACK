# EduTrack – Student Learning and Performance Analytics Platform

EduTrack is a full-stack web application designed to improve the learning experience through course management, AI-powered question generation, online assessments, automatic grading, and student performance analytics.

The platform provides three user roles: **Admin, Instructor, and Student**, each with role-specific features and access permissions.

## Live Application

- **Frontend:** https://edu-track-phi-rust.vercel.app/
- **Backend:** https://edutrack-f59z.onrender.com
- **GitHub Repository:** https://github.com/bhanuprasad94411-rgb/EduTrack

## Features

### 1. Admin

- View dashboard statistics.
- View all registered users.
- Search and filter users.
- Manage user roles.
- Monitor total users, students, instructors, courses, and assessments.

### 2. Instructor

- Create and manage courses.
- Review, approve, or reject student course enrollment requests.
- Add, edit, delete, and preview learning materials (PDFs, Google Drive links, YouTube/direct videos, and web links).
- Create, edit, delete, and review question banks with status filters and bulk approval.
- Generate up to 20 multiple-choice questions per batch using Google Gemini AI and review them inline.
- Create and publish assessments with live question-count totals.
- Monitor student submissions and release assessment results.

### 3. Student

- Register and log in securely (minimum 8-character password).
- Browse active courses and request enrollment (unlocked once approved by the instructor).
- Access and preview course learning materials inline (PDFs, Google Drive links, videos).
- Attempt timed multiple-choice assessments with locally auto-saved answers and clear attempt status (`Start Test` / `Resume Test` / `View Result`).
- Submit assessments and receive automatically calculated, rounded scores.
- View results after instructor release.
- Track topic-wise performance with visual mastery progress bars.
- Receive recommendations for topics scoring below 50%.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| API Communication | Axios |
| AI Integration | Google Gemini API |
| Version Control | Git, GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

## Project Structure

```text
EduTrack/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── .gitignore
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── AppLayout.jsx
│   │   │   └── MaterialPreview.jsx
│   │   ├── context/
│   │   ├── pages/
│   │   │   └── ... (including StudentCourses.jsx)
│   │   └── services/
│   ├── package.json
│   └── vite.config.js
│
└── .gitignore
```

## Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Google Gemini API key
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/bhanuprasad94411-rgb/EduTrack.git
cd EduTrack
```

### 2. Backend Setup

Navigate to the backend folder:

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder and configure the following variables:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key

TEST_ADMIN_EMAIL=your_admin_email
TEST_ADMIN_PASSWORD=your_admin_password
TEST_INSTRUCTOR_EMAIL=your_instructor_email
TEST_INSTRUCTOR_PASSWORD=your_instructor_password
```

Replace the placeholder values with your own credentials. Never upload the `.env` file or expose API keys, passwords, or database credentials on GitHub.

Start the backend server:

```bash
npm start
```

The backend runs locally at:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal and navigate to the frontend folder:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

### 4. Frontend Environment Configuration

The frontend uses the `VITE_API_URL` environment variable to communicate with the backend.

For local development, the default API URL is:

```env
VITE_API_URL=http://localhost:5000/api
```

For production deployment, configure the following environment variable in Vercel (Type: **Config**):

```env
VITE_API_URL=https://edutrack-f59z.onrender.com/api
```

In MongoDB Atlas, allow **Network Access** from Render (`0.0.0.0/0`) and add `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY` in Render's **Environment** settings.

## Production Deployment

EduTrack is deployed using the following services:

- **Frontend Hosting:** Vercel
- **Backend Hosting:** Render
- **Database Hosting:** MongoDB Atlas

The React frontend communicates with the Express backend through REST APIs. MongoDB Atlas stores user information, courses, learning materials, questions, assessments, submissions, and performance data.

The backend exposes a health-check endpoint:

`https://edutrack-f59z.onrender.com/api/health`

## AI Integration

EduTrack integrates the Google Gemini API to generate educational multiple-choice questions based on instructor-provided topics.

The AI question generation workflow includes:

1. Instructor selects a course and enters a topic.
2. The application sends the topic and question count to the backend.
3. The backend communicates with the Gemini API.
4. Generated questions are stored in MongoDB with pending status.
5. Instructors review and approve or reject the generated questions.
6. Only approved questions can be used in assessments.

AI-generated content may require verification for accuracy. Instructor approval helps ensure the quality of assessment questions.

## Security and Assessment Rules

- Passwords are hashed using bcrypt.
- JWT-based authentication is implemented.
- Role-based access control restricts protected operations using the user's current role loaded from MongoDB.
- Students can access course materials and assessments only after their enrollment request is approved by the course instructor.
- Assessment timers use server-side expiry timestamps and persist across page refreshes; in-progress answers auto-save locally in the browser.
- A short grace period ensures automatic timer submissions complete cleanly.
- Duplicate assessment submissions and duplicate enrollment requests are prevented.
- Correct answers are not exposed during active assessments.
- Assessment results remain hidden until released by the instructor.
- Questions already used in an assessment cannot be deleted.
- Admin, instructor, and student operations are restricted according to their roles.

## Assessment and Performance Analytics

EduTrack provides timed MCQ assessments and automatic grading.

After a student submits an assessment:

- Answers are evaluated by the backend.
- Scores and percentages are calculated automatically.
- Results are stored in MongoDB.
- Students can view results after the instructor releases them.

The analytics module calculates topic-wise student performance using assessment submission data.

Topics where student performance is below 50% are identified, and recommendations are provided to encourage revision and additional practice.

## AI Usage Declaration

Google Gemini AI is integrated into EduTrack for generating educational multiple-choice questions.

AI-generated questions are stored with pending status and require instructor review and approval before being used in assessments.

AI assistance was also used during development for technical guidance, debugging, code explanations, and implementation support.

All AI-generated content is subject to verification.

## Current Limitations

- Render's free backend instance may spin down after inactivity, resulting in a delay during the first request.
- AI question generation depends on Gemini API availability and valid API credentials.
- Analytics depend on recorded assessment submissions and released results.
- Learning recommendations currently use a simple 50% performance threshold.
- The application currently supports multiple-choice question assessments.

## Future Enhancements

- Add advanced student performance reports and visualizations.
- Support additional assessment question types.
- Improve personalized learning recommendations using AI.
- Add downloadable student performance reports.
- Improve the user interface and mobile responsiveness.
- Introduce additional learning analytics and progress tracking features.

## Submission Details

- **Full Name:** `<Your Full Name>`
- **Roll Number:** `<Your Roll Number>`
- **Live Frontend:** https://edu-track-phi-rust.vercel.app/
- **Live Backend:** https://edutrack-f59z.onrender.com
- **GitHub Repository:** https://github.com/bhanuprasad94411-rgb/EduTrack
- **Demonstration Video (max 15 min, audio narration):** `<Add Public Video URL>`

### Test Login Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `<admin-email>` | `<admin-password>` |
| Instructor | `<instructor-email>` | `<instructor-password>` |
| Student | `<student-email>` | `<student-password>` |

### Requirement Completion Checklist

- [x] User authentication (JWT + bcrypt) and role-based access control (Admin, Instructor, Student)
- [x] Course and learning material management (with inline PDF/Drive/Video preview, edit & delete)
- [x] Admin management of students, instructors, and courses (search, role change, course activate/deactivate)
- [x] Request-based student enrollment with Instructor approval, rejection, and removal
- [x] AI-generated MCQs using Google Gemini with configurable **topic, difficulty (`Easy / Medium / Hard`), learning material context, and count (1–20)**
- [x] Instructor review, edit, delete, filter, and bulk approval of AI/manual questions
- [x] Online MCQ assessments with configurable **duration and passing marks**
- [x] Server-side persistent timer, local auto-save, duplicate submission prevention, and automatic grading
- [x] Correct answers hidden during active tests and revealed in question-by-question review **after** results release
- [x] Student & Instructor topic-wise performance analytics calculated from real MongoDB records
- [x] Personalized learning recommendations for topics scoring below 50%
- [x] Search, filtering, and downloadable CSV performance report
- [x] Responsive desktop sidebar + mobile bottom tab bar UI & user Profile (avatar, name, email, password, student social links)
- [x] Sufficient demonstration data in MongoDB Atlas (users for all 3 roles, courses, materials, questions, assessments, submissions)

## Repository

**GitHub:** https://github.com/bhanuprasad94411-rgb/EduTrack

**Live Application:** https://edu-track-phi-rust.vercel.app/

---

**Developed as a Full-Stack Student Learning and Performance Analytics Platform.**