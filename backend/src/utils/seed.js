require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Topic = require('../models/Topic');
const LearningMaterial = require('../models/LearningMaterial');
const Question = require('../models/Question');
const Assessment = require('../models/Assessment');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const AssessmentResult = require('../models/AssessmentResult');
const Recommendation = require('../models/Recommendation');
const Activity = require('../models/Activity');
const { updateRecommendationsForStudent } = require('../services/recommendationService');

const runSeed = async () => {
  await connectDB();
  console.log('Clearing existing EduTrack collections...');

  await Promise.all([
    User.deleteMany({}),
    Course.deleteMany({}),
    Enrollment.deleteMany({}),
    Topic.deleteMany({}),
    LearningMaterial.deleteMany({}),
    Question.deleteMany({}),
    Assessment.deleteMany({}),
    AssessmentAttempt.deleteMany({}),
    AssessmentResult.deleteMany({}),
    Recommendation.deleteMany({}),
    Activity.deleteMany({}),
  ]);

  // 1. Users
  const adminEmail = (process.env.TEST_ADMIN_EMAIL || 'govind@gmail.com').toLowerCase();
  const adminPassword = process.env.TEST_ADMIN_PASSWORD || 'Govind@12345';
  const instEmail = (process.env.TEST_INSTRUCTOR_EMAIL || 'lakshmi@gmail.com').toLowerCase();
  const instPassword = process.env.TEST_INSTRUCTOR_PASSWORD || 'Lakshmi@12345';

  const adminHash = await User.hashPassword(adminPassword);
  const instHash = await User.hashPassword(instPassword);
  const studHash = await User.hashPassword('Student@123');

  const admin = await User.create({
    name: 'Govind',
    email: adminEmail,
    passwordHash: adminHash,
    role: 'admin',
    department: 'Academic Administration',
    bio: 'Platform administrator overseeing courses, faculty, and student analytics.',
    phone: '+91 98000 10001',
  });

  const [inst1, inst2] = await User.create([
    {
      name: 'Lakshmi',
      email: instEmail,
      passwordHash: instHash,
      role: 'instructor',
      department: 'Computer Science',
      bio: 'Senior faculty specializing in Python programming, data structures, and algorithms.',
      phone: '+91 98000 20001',
    },
    {
      name: 'Prof. Meera Iyer',
      email: 'meera.iyer@edutrack.demo',
      passwordHash: instHash,
      role: 'instructor',
      department: 'Web Engineering',
      bio: 'Full-stack instructor focused on modern MERN architecture, REST APIs, and databases.',
      phone: '+91 98000 20002',
    },
  ]);

  const students = await User.create([
    {
      name: 'Aarav Sharma',
      email: 'aarav.sharma@edutrack.demo',
      passwordHash: studHash,
      role: 'student',
      department: 'B.Tech CSE',
      studentId: 'ET-2026-001',
      bio: 'Aspiring software engineer interested in AI and backend systems.',
    },
    {
      name: 'Diya Patel',
      email: 'diya.patel@edutrack.demo',
      passwordHash: studHash,
      role: 'student',
      department: 'B.Tech CSE',
      studentId: 'ET-2026-002',
      bio: 'Frontend enthusiast building accessible web applications.',
    },
    {
      name: 'Rohan Verma',
      email: 'rohan.verma@edutrack.demo',
      passwordHash: studHash,
      role: 'student',
      department: 'B.Tech IT',
      studentId: 'ET-2026-003',
      bio: 'Focused on data structures and competitive programming.',
    },
    {
      name: 'Sneha Reddy',
      email: 'sneha.reddy@edutrack.demo',
      passwordHash: studHash,
      role: 'student',
      department: 'B.Sc CS',
      studentId: 'ET-2026-004',
      bio: 'Passionate about full-stack JavaScript and cloud deployment.',
    },
    {
      name: 'Vikram Joshi',
      email: 'vikram.joshi@edutrack.demo',
      passwordHash: studHash,
      role: 'student',
      department: 'BCA',
      studentId: 'ET-2026-005',
      bio: 'Exploring databases, analytics, and Python automation.',
    },
  ]);

  // 2. Courses
  const [pyCourse, webCourse, dbCourse] = await Course.create([
    {
      title: 'Python Programming Fundamentals',
      code: 'CS101',
      description:
        'A structured foundation in Python covering variables, data types, control flow loops, functions, and modular problem solving.',
      category: 'Programming',
      difficulty: 'Beginner',
      instructor: inst1._id,
      thumbnailColor: '#3730a3',
      createdBy: admin._id,
    },
    {
      title: 'Full-Stack Web Development (MERN)',
      code: 'WD201',
      description:
        'Hands-on engineering of scalable web applications using React, Node.js, Express REST APIs, and JWT authentication.',
      category: 'Web Development',
      difficulty: 'Intermediate',
      instructor: inst2._id,
      thumbnailColor: '#6d28d9',
      createdBy: admin._id,
    },
    {
      title: 'Database Systems & MongoDB',
      code: 'DB102',
      description:
        'Relational and document database design, indexing strategies, aggregation pipelines, and schema modeling best practices.',
      category: 'Databases',
      difficulty: 'Intermediate',
      instructor: inst2._id,
      thumbnailColor: '#0f766e',
      createdBy: admin._id,
    },
  ]);

  // 3. Enrollments
  const enrollmentsData = [];
  for (const s of students) {
    enrollmentsData.push({ student: s._id, course: pyCourse._id, progressPercent: 0 });
    enrollmentsData.push({ student: s._id, course: webCourse._id, progressPercent: 0 });
  }
  enrollmentsData.push({ student: students[0]._id, course: dbCourse._id, progressPercent: 0 });
  enrollmentsData.push({ student: students[1]._id, course: dbCourse._id, progressPercent: 0 });
  enrollmentsData.push({ student: students[4]._id, course: dbCourse._id, progressPercent: 0 });
  await Enrollment.insertMany(enrollmentsData);

  // 4. Topics & Subtopics
  const [pyBasics, pyLoops, pyFuncs] = await Topic.create([
    {
      course: pyCourse._id,
      title: 'Python Basics',
      description: 'Core syntax, variables, data types, input/output, and operators.',
      order: 1,
      subtopics: [
        { title: 'Variables & Data Types', description: 'int, float, str, bool, and dynamic typing' },
        { title: 'Operators & Expressions', description: 'Arithmetic, comparison, and logical operators' },
      ],
      createdBy: inst1._id,
    },
    {
      course: pyCourse._id,
      title: 'Loops',
      description: 'Iteration with for loops, while loops, range(), break, continue, and nested loops.',
      order: 2,
      subtopics: [
        { title: 'For & While Loops', description: 'Iterating over sequences and conditional loops' },
        { title: 'Loop Control Statements', description: 'break, continue, pass, and nested iteration' },
      ],
      createdBy: inst1._id,
    },
    {
      course: pyCourse._id,
      title: 'Functions',
      description: 'Defining reusable functions, parameters, return values, scope, and lambdas.',
      order: 3,
      subtopics: [
        { title: 'Parameters & Return Values', description: 'Positional, keyword, and default arguments' },
        { title: 'Scope & Recursion', description: 'Local vs global scope and base cases' },
      ],
      createdBy: inst1._id,
    },
  ]);

  const [webReact, webExpress] = await Topic.create([
    {
      course: webCourse._id,
      title: 'React Fundamentals',
      description: 'Components, props, state hooks, lifecycle effects, and routing.',
      order: 1,
      subtopics: [
        { title: 'Hooks (useState & useEffect)', description: 'Managing component state and side effects' },
        { title: 'Context API & Routing', description: 'Global state sharing and protected routes' },
      ],
      createdBy: inst2._id,
    },
    {
      course: webCourse._id,
      title: 'Express REST APIs',
      description: 'Routing, middleware chains, request validation, error handling, and JWT security.',
      order: 2,
      subtopics: [
        { title: 'Middleware & Validation', description: 'Custom guards and payload sanitization' },
        { title: 'JWT Authentication', description: 'Stateless auth tokens and RBAC' },
      ],
      createdBy: inst2._id,
    },
  ]);

  const [dbModeling, dbAgg] = await Topic.create([
    {
      course: dbCourse._id,
      title: 'Schema Modeling & Indexes',
      description: 'Designing embedded vs referenced MongoDB schemas and compound indexes.',
      order: 1,
      subtopics: [
        { title: 'Referencing vs Embedding', description: 'Modeling one-to-many relationships cleanly' },
        { title: 'Indexing Strategies', description: 'Unique, compound, and text indexes' },
      ],
      createdBy: inst2._id,
    },
    {
      course: dbCourse._id,
      title: 'Aggregation Pipelines',
      description: 'Transforming and summarizing collections with $match, $group, $lookup, and $project.',
      order: 2,
      subtopics: [
        { title: 'Grouping & Metrics', description: 'Computing averages, counts, and pass rates' },
      ],
      createdBy: inst2._id,
    },
  ]);

  // 5. Learning Materials
  const materials = await LearningMaterial.create([
    {
      course: pyCourse._id,
      topic: pyBasics._id,
      subtopic: 'Variables & Data Types',
      title: 'Python Basics Quick Reference Guide',
      description: 'Concise overview of Python data types, type conversion, and string formatting.',
      type: 'link',
      externalUrl: 'https://docs.python.org/3/tutorial/introduction.html',
      uploadedBy: inst1._id,
      views: 42,
    },
    {
      course: pyCourse._id,
      topic: pyLoops._id,
      subtopic: 'For & While Loops',
      title: 'Mastering Python Loops — Complete Tutorial',
      description: 'Step-by-step video walkthrough covering for loops, while loops, and common pitfalls.',
      type: 'video',
      externalUrl: 'https://www.youtube.com/watch?v=6iF8Xb7Z3wQ',
      uploadedBy: inst1._id,
      views: 68,
    },
    {
      course: pyCourse._id,
      topic: pyLoops._id,
      subtopic: 'Loop Control Statements',
      title: 'Interactive Practice: Break, Continue & Nested Loops',
      description: 'Hands-on reading explaining loop termination, range() step values, and nested patterns.',
      type: 'link',
      externalUrl: 'https://realpython.com/python-for-loop/',
      uploadedBy: inst1._id,
      views: 55,
    },
    {
      course: pyCourse._id,
      topic: pyFuncs._id,
      subtopic: 'Parameters & Return Values',
      title: 'Defining Clean Python Functions',
      description: 'Best practices for writing modular, testable Python functions with default arguments.',
      type: 'link',
      externalUrl: 'https://realpython.com/defining-your-own-python-function/',
      uploadedBy: inst1._id,
      views: 31,
    },
    {
      course: webCourse._id,
      topic: webReact._id,
      subtopic: 'Hooks (useState & useEffect)',
      title: 'React Official Hooks & State Guide',
      description: 'Official documentation covering state updates, effect cleanup, and rendering behavior.',
      type: 'link',
      externalUrl: 'https://react.dev/learn/managing-state',
      uploadedBy: inst2._id,
      views: 47,
    },
    {
      course: webCourse._id,
      topic: webExpress._id,
      subtopic: 'JWT Authentication',
      title: 'Express Middleware & REST Security Walkthrough',
      description: 'Video lesson on middleware ordering, centralized error handling, and JWT guards.',
      type: 'video',
      externalUrl: 'https://www.youtube.com/watch?v=mbsmsi7l3r4',
      uploadedBy: inst2._id,
      views: 39,
    },
    {
      course: dbCourse._id,
      topic: dbModeling._id,
      subtopic: 'Indexing Strategies',
      title: 'MongoDB Data Modeling & Indexes Manual',
      description: 'Official MongoDB guide for unique, compound, and text indexes.',
      type: 'link',
      externalUrl: 'https://www.mongodb.com/docs/manual/indexes/',
      uploadedBy: inst2._id,
      views: 25,
    },
    {
      course: dbCourse._id,
      topic: dbAgg._id,
      subtopic: 'Grouping & Metrics',
      title: 'MongoDB Aggregation Framework Reference',
      description: 'Deep dive into $match, $group, $sort, and analytics pipeline stages.',
      type: 'link',
      externalUrl: 'https://www.mongodb.com/docs/manual/aggregation/',
      uploadedBy: inst2._id,
      views: 21,
    },
  ]);

  // Mark a few materials completed for Aarav so progress bars look authentic
  await Enrollment.updateOne(
    { student: students[0]._id, course: pyCourse._id },
    { $set: { completedMaterials: [materials[0]._id, materials[3]._id], progressPercent: 50 } }
  );
  await Enrollment.updateOne(
    { student: students[1]._id, course: pyCourse._id },
    { $set: { completedMaterials: [materials[0]._id, materials[1]._id, materials[2]._id], progressPercent: 75 } }
  );

  // 6. Approved Questions (mix of manual and AI-generated + instructor-approved)
  const pyQuestions = await Question.create([
    // Python Basics (2)
    {
      course: pyCourse._id,
      topic: pyBasics._id,
      subtopic: 'Variables & Data Types',
      questionText: 'Which of the following is an immutable data type in Python?',
      options: ['list', 'dict', 'tuple', 'set'],
      correctAnswerIndex: 2,
      explanation: 'Tuples cannot be modified after creation, whereas lists, dicts, and sets are mutable.',
      difficulty: 'Easy',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
    {
      course: pyCourse._id,
      topic: pyBasics._id,
      subtopic: 'Operators & Expressions',
      questionText: 'What is the output of the expression 17 // 5 in Python 3?',
      options: ['3.4', '3', '2', '4'],
      correctAnswerIndex: 1,
      explanation: 'The // operator performs floor division, returning the largest integer less than or equal to 3.4, which is 3.',
      difficulty: 'Easy',
      marks: 1,
      source: 'ai',
      aiProvider: 'gemini',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
    // Loops (2)
    {
      course: pyCourse._id,
      topic: pyLoops._id,
      subtopic: 'For & While Loops',
      questionText: 'How many times does the loop `for i in range(2, 10, 2):` execute?',
      options: ['3 times', '4 times', '5 times', '8 times'],
      correctAnswerIndex: 1,
      explanation: 'range(2, 10, 2) yields 2, 4, 6, and 8 — stopping before 10 — so it executes 4 times.',
      difficulty: 'Medium',
      marks: 1,
      source: 'ai',
      aiProvider: 'gemini',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
    {
      course: pyCourse._id,
      topic: pyLoops._id,
      subtopic: 'Loop Control Statements',
      questionText: 'Which statement immediately skips the rest of the current loop iteration and moves to the next one?',
      options: ['break', 'pass', 'continue', 'return'],
      correctAnswerIndex: 2,
      explanation: '`continue` jumps directly to the next iteration, whereas `break` terminates the entire loop.',
      difficulty: 'Easy',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
    // Functions (2)
    {
      course: pyCourse._id,
      topic: pyFuncs._id,
      subtopic: 'Parameters & Return Values',
      questionText: 'What value does a Python function return if it completes without executing a return statement?',
      options: ['0', 'False', 'None', 'undefined'],
      correctAnswerIndex: 2,
      explanation: 'In Python, functions without an explicit return statement implicitly return None.',
      difficulty: 'Easy',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
    {
      course: pyCourse._id,
      topic: pyFuncs._id,
      subtopic: 'Scope & Recursion',
      questionText: 'Why must every recursive function define a base case?',
      options: [
        'To improve string formatting',
        'To prevent infinite recursion and stack overflow',
        'To convert local variables to global ones',
        'To allow multiple return types',
      ],
      correctAnswerIndex: 1,
      explanation: 'A base case terminates recursive calls; without it, Python raises a RecursionError.',
      difficulty: 'Medium',
      marks: 1,
      source: 'ai',
      aiProvider: 'gemini',
      status: 'approved',
      createdBy: inst1._id,
      approvedBy: inst1._id,
      approvedAt: new Date(),
    },
  ]);

  // Add one pending AI-generated draft question so instructors can see the approval workflow immediately
  await Question.create({
    course: pyCourse._id,
    topic: pyLoops._id,
    subtopic: 'For & While Loops',
    questionText: 'When is a `while` loop generally preferred over a `for` loop in Python?',
    options: [
      'When the exact number of iterations is unknown beforehand and depends on a condition',
      'When iterating strictly over a fixed-length tuple',
      'When defining a class constructor',
      'When importing standard library modules',
    ],
    correctAnswerIndex: 0,
    explanation: 'While loops run as long as a boolean condition remains true, ideal when iteration count is dynamic.',
    difficulty: 'Medium',
    marks: 1,
    source: 'ai',
    aiProvider: 'fallback-smart-generator',
    status: 'draft',
    createdBy: inst1._id,
  });

  const webQuestions = await Question.create([
    {
      course: webCourse._id,
      topic: webReact._id,
      subtopic: 'Hooks (useState & useEffect)',
      questionText: 'Passing an empty dependency array `[]` to React useEffect causes the effect to run:',
      options: [
        'On every single re-render',
        'Only once after the initial mount',
        'Never',
        'Only when the browser resizes',
      ],
      correctAnswerIndex: 1,
      explanation: 'An empty dependency array tells React the effect does not depend on any props or state, so it runs once on mount.',
      difficulty: 'Easy',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
    {
      course: webCourse._id,
      topic: webReact._id,
      subtopic: 'Context API & Routing',
      questionText: 'Which hook is used to consume a value provided by React Context?',
      options: ['useRef', 'useMemo', 'useContext', 'useReducer'],
      correctAnswerIndex: 2,
      explanation: 'useContext(MyContext) subscribes the component to the nearest matching Context Provider.',
      difficulty: 'Easy',
      marks: 1,
      source: 'ai',
      aiProvider: 'openai',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
    {
      course: webCourse._id,
      topic: webExpress._id,
      subtopic: 'JWT Authentication',
      questionText: 'Which HTTP status code should an API return when a request lacks a valid authentication token?',
      options: ['200 OK', '401 Unauthorized', '404 Not Found', '500 Internal Server Error'],
      correctAnswerIndex: 1,
      explanation: '401 Unauthorized indicates missing or invalid authentication credentials.',
      difficulty: 'Medium',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
    {
      course: webCourse._id,
      topic: webExpress._id,
      subtopic: 'Middleware & Validation',
      questionText: 'In Express.js, what must a middleware function call to pass control to the next handler?',
      options: ['continue()', 'next()', 'proceed()', 'forward()'],
      correctAnswerIndex: 1,
      explanation: 'Calling next() invokes the next middleware or route handler in the Express pipeline.',
      difficulty: 'Easy',
      marks: 1,
      source: 'ai',
      aiProvider: 'openai',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
  ]);

  const dbQuestions = await Question.create([
    {
      course: dbCourse._id,
      topic: dbModeling._id,
      subtopic: 'Indexing Strategies',
      questionText: 'What is the primary benefit of creating a unique compound index on `{ assessment: 1, student: 1 }`?',
      options: [
        'It automatically backs up documents to AWS S3',
        'It speeds up lookups and enforces no duplicate attempts per student at the database level',
        'It compresses JSON payloads over HTTP',
        'It replaces password hashing',
      ],
      correctAnswerIndex: 1,
      explanation: 'A unique compound index prevents duplicate records atomically while accelerating queries on that key pair.',
      difficulty: 'Medium',
      marks: 1,
      source: 'manual',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
    {
      course: dbCourse._id,
      topic: dbAgg._id,
      subtopic: 'Grouping & Metrics',
      questionText: 'Which MongoDB aggregation stage filters documents before passing them to subsequent stages?',
      options: ['$group', '$match', '$project', '$lookup'],
      correctAnswerIndex: 1,
      explanation: '$match filters documents early in the pipeline and can leverage collection indexes.',
      difficulty: 'Easy',
      marks: 1,
      source: 'ai',
      aiProvider: 'gemini',
      status: 'approved',
      createdBy: inst2._id,
      approvedBy: inst2._id,
      approvedAt: new Date(),
    },
  ]);

  // 7. Assessments
  const pyMidterm = await Assessment.create({
    title: 'Python Core Foundations Quiz',
    description: 'Comprehensive quiz covering Python Basics, Loops, and Functions.',
    course: pyCourse._id,
    topic: pyBasics._id,
    durationMinutes: 15,
    totalMarks: pyQuestions.length,
    passingMarks: 3,
    questionCount: pyQuestions.length,
    difficulty: 'Mixed',
    questions: pyQuestions.map((q) => q._id),
    status: 'published',
    resultsReleased: true,
    createdBy: inst1._id,
    publishedAt: new Date(Date.now() - 10 * 86400000),
  });

  const webQuiz = await Assessment.create({
    title: 'MERN Stack & JWT Security Assessment',
    description: 'Evaluate your understanding of React hooks, Context API, Express middleware, and JWT auth.',
    course: webCourse._id,
    topic: webReact._id,
    durationMinutes: 12,
    totalMarks: webQuestions.length,
    passingMarks: 2,
    questionCount: webQuestions.length,
    difficulty: 'Medium',
    questions: webQuestions.map((q) => q._id),
    status: 'published',
    resultsReleased: true,
    createdBy: inst2._id,
    publishedAt: new Date(Date.now() - 5 * 86400000),
  });

  await Assessment.create({
    title: 'MongoDB Indexing & Aggregation Test',
    description: 'Available assessment testing schema modeling, unique indexes, and aggregation pipelines.',
    course: dbCourse._id,
    topic: dbModeling._id,
    durationMinutes: 10,
    totalMarks: dbQuestions.length,
    passingMarks: 1,
    questionCount: dbQuestions.length,
    difficulty: 'Medium',
    questions: dbQuestions.map((q) => q._id),
    status: 'published',
    resultsReleased: false,
    createdBy: inst2._id,
    publishedAt: new Date(Date.now() - 2 * 86400000),
  });

  // Helper to seed an attempt + result and trigger recommendations
  const seedAttemptResult = async ({ assessment, questions, student, selectedIndices, daysAgo }) => {
    const start = new Date(Date.now() - daysAgo * 86400000);
    const expires = new Date(start.getTime() + assessment.durationMinutes * 60000);
    const submitted = new Date(start.getTime() + 6 * 60000);

    const answers = [];
    const answersDetail = [];
    const topicAgg = new Map();
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;
    let obtained = 0;

    questions.forEach((q, i) => {
      const sel = selectedIndices[i];
      if (sel !== null && sel !== undefined) {
        answers.push({ question: q._id, selectedOptionIndex: sel, answeredAt: submitted });
      }
      const isCorrect = sel !== null && sel !== undefined && sel === q.correctAnswerIndex;
      if (sel === null || sel === undefined) unanswered += 1;
      else if (isCorrect) {
        correct += 1;
        obtained += q.marks || 1;
      } else {
        incorrect += 1;
      }
      answersDetail.push({
        question: q._id,
        selectedOptionIndex: sel,
        isCorrect,
        marksAwarded: isCorrect ? q.marks || 1 : 0,
      });

      const tid = String(q.topic);
      const tTitle =
        tid === String(pyBasics._id)
          ? 'Python Basics'
          : tid === String(pyLoops._id)
          ? 'Loops'
          : tid === String(pyFuncs._id)
          ? 'Functions'
          : tid === String(webReact._id)
          ? 'React Fundamentals'
          : tid === String(webExpress._id)
          ? 'Express REST APIs'
          : 'General';
      const cur = topicAgg.get(tid) || { topic: q.topic, topicTitle: tTitle, total: 0, correct: 0 };
      cur.total += 1;
      if (isCorrect) cur.correct += 1;
      topicAgg.set(tid, cur);
    });

    const topicBreakdown = Array.from(topicAgg.values()).map((t) => ({
      ...t,
      percentage: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
    }));

    const attempt = await AssessmentAttempt.create({
      assessment: assessment._id,
      student: student._id,
      startedAt: start,
      expiresAt: expires,
      submittedAt: submitted,
      status: 'submitted',
      answers,
    });

    const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
    const percentage = Math.round((obtained / totalMarks) * 100);
    const passed = obtained >= assessment.passingMarks;

    await AssessmentResult.create({
      attempt: attempt._id,
      assessment: assessment._id,
      student: student._id,
      course: assessment.course,
      totalQuestions: questions.length,
      correctCount: correct,
      incorrectCount: incorrect,
      unansweredCount: unanswered,
      totalMarks,
      obtainedMarks: obtained,
      passingMarks: assessment.passingMarks,
      percentage,
      passed,
      topicBreakdown,
      answersDetail,
      gradedAt: submitted,
    });

    await updateRecommendationsForStudent(student._id, assessment.course, topicBreakdown);
  };

  // Aarav: Strong in Basics (100%) & Functions (100%), WEAK in Loops (0% < 50% -> triggers Loop recommendations!)
  await seedAttemptResult({
    assessment: pyMidterm,
    questions: pyQuestions,
    student: students[0],
    selectedIndices: [2, 1, 0, 0, 2, 1],
    daysAgo: 8,
  });
  // Diya: High scorer across Python
  await seedAttemptResult({
    assessment: pyMidterm,
    questions: pyQuestions,
    student: students[1],
    selectedIndices: [2, 1, 1, 2, 2, 1],
    daysAgo: 7,
  });
  // Rohan: Weak in Basics (50%) & Functions (0% < 50% -> triggers Functions recommendation!)
  await seedAttemptResult({
    assessment: pyMidterm,
    questions: pyQuestions,
    student: students[2],
    selectedIndices: [2, 0, 1, 2, 0, 0],
    daysAgo: 6,
  });
  // Sneha: Failed overall (2/6 = 33%)
  await seedAttemptResult({
    assessment: pyMidterm,
    questions: pyQuestions,
    student: students[3],
    selectedIndices: [2, 0, 0, 1, 2, 0],
    daysAgo: 5,
  });

  // Web Quiz attempts
  await seedAttemptResult({
    assessment: webQuiz,
    questions: webQuestions,
    student: students[0],
    selectedIndices: [1, 2, 1, 1],
    daysAgo: 3,
  });
  await seedAttemptResult({
    assessment: webQuiz,
    questions: webQuestions,
    student: students[1],
    selectedIndices: [1, 2, 0, 0],
    daysAgo: 2,
  });
  await seedAttemptResult({
    assessment: webQuiz,
    questions: webQuestions,
    student: students[3],
    selectedIndices: [1, 2, 1, 0],
    daysAgo: 1,
  });

  // 8. Seed Activity Feed
  await Activity.create([
    {
      user: admin._id,
      role: 'admin',
      action: 'course_created',
      description: 'Created course "Python Programming Fundamentals" (CS101)',
      createdAt: new Date(Date.now() - 14 * 86400000),
    },
    {
      user: inst1._id,
      role: 'instructor',
      action: 'ai_questions_generated',
      description: 'Generated and approved AI MCQs for Python Core Foundations Quiz',
      createdAt: new Date(Date.now() - 11 * 86400000),
    },
    {
      user: inst1._id,
      role: 'instructor',
      action: 'assessment_published',
      description: 'Published assessment "Python Core Foundations Quiz"',
      createdAt: new Date(Date.now() - 10 * 86400000),
    },
    {
      user: students[0]._id,
      role: 'student',
      action: 'assessment_submitted',
      description: 'Aarav Sharma completed "Python Core Foundations Quiz" with 67% (Pass)',
      createdAt: new Date(Date.now() - 8 * 86400000),
    },
    {
      user: students[0]._id,
      role: 'student',
      action: 'assessment_submitted',
      description: 'Aarav Sharma completed "MERN Stack & JWT Security Assessment" with 100% (Pass)',
      createdAt: new Date(Date.now() - 3 * 86400000),
    },
    {
      user: inst2._id,
      role: 'instructor',
      action: 'assessment_published',
      description: 'Published assessment "MongoDB Indexing & Aggregation Test"',
      createdAt: new Date(Date.now() - 2 * 86400000),
    },
  ]);

  const recCount = await Recommendation.countDocuments();
  console.log('\nEduTrack seed complete!');
  console.log(`  Users: 1 admin, 2 instructors, ${students.length} students`);
  console.log('  Courses: 3 | Topics: 7 | Materials: 8 | Assessments: 3');
  console.log(`  Recommendations generated from weak topics (<50%): ${recCount}`);
  console.log('\nDemo credentials:');
  console.log('  Admin:      admin@edutrack.demo       / Admin@123');
  console.log('  Instructor: arjun.mehta@edutrack.demo / Instructor@123');
  console.log('  Instructor: meera.iyer@edutrack.demo  / Instructor@123');
  console.log('  Student:    aarav.sharma@edutrack.demo / Student@123');

  await mongoose.disconnect();
};

runSeed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
