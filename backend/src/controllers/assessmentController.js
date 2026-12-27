const Assessment = require('../models/Assessment');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const AssessmentResult = require('../models/AssessmentResult');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Question = require('../models/Question');
const { ensureCourseAccess } = require('./courseController');
const { gradeAttempt } = require('../services/gradingService');
const { logActivity } = require('../utils/activityLogger');

exports.listAssessments = async (req, res, next) => {
  try {
    const { courseId, status, difficulty, search = '' } = req.query;
    const filter = {};

    if (req.user.role === 'instructor') {
      const assigned = await Course.distinct('_id', {
        $or: [{ instructor: req.user._id }, { createdBy: req.user._id }],
      });
      filter.course = courseId ? courseId : { $in: assigned };
      if (courseId) await ensureCourseAccess(courseId, req.user);
    } else if (req.user.role === 'student') {
      const enrolled = await Enrollment.distinct('course', {
        student: req.user._id,
        $or: [{ status: 'approved' }, { status: { $exists: false } }],
      });
      filter.course = courseId ? courseId : { $in: enrolled };
      if (courseId) await ensureCourseAccess(courseId, req.user);
      filter.status = 'published';
    } else if (courseId) {
      filter.course = courseId;
    }

    if (status && req.user.role !== 'student') filter.status = status;
    if (difficulty) filter.difficulty = difficulty;
    if (search.trim()) filter.title = new RegExp(search.trim(), 'i');

    const assessments = await Assessment.find(filter)
      .select('-questions')
      .populate('course', 'title code thumbnailColor')
      .populate('topic', 'title')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const aIds = assessments.map((a) => a._id);

    if (req.user.role === 'student') {
      const [attempts, results] = await Promise.all([
        AssessmentAttempt.find({ student: req.user._id, assessment: { $in: aIds } })
          .select('assessment status startedAt expiresAt submittedAt')
          .lean(),
        AssessmentResult.find({ student: req.user._id, assessment: { $in: aIds } })
          .select('assessment percentage passed obtainedMarks totalMarks gradedAt')
          .lean(),
      ]);

      const attemptMap = new Map(attempts.map((a) => [String(a.assessment), a]));
      const resultMap = new Map(results.map((r) => [String(r.assessment), r]));

      const data = assessments.map((a) => {
        const rawResult = resultMap.get(String(a._id)) || null;
        const safeResult = rawResult
          ? a.resultsReleased
            ? { ...rawResult, resultsReleased: true }
            : { _id: rawResult._id, assessment: rawResult.assessment, gradedAt: rawResult.gradedAt, resultsReleased: false }
          : null;
        return {
          ...a,
          myAttempt: attemptMap.get(String(a._id)) || null,
          myResult: safeResult,
        };
      });
      return res.json({ success: true, data });
    }

    const submissionCounts = await AssessmentResult.aggregate([
      { $match: { assessment: { $in: aIds } } },
      { $group: { _id: '$assessment', count: { $sum: 1 }, avgScore: { $avg: '$percentage' } } },
    ]);
    const subMap = new Map(submissionCounts.map((s) => [String(s._id), s]));

    const data = assessments.map((a) => {
      const s = subMap.get(String(a._id));
      return {
        ...a,
        submissionCount: s ? s.count : 0,
        avgScore: s ? Math.round(s.avgScore) : null,
      };
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.getAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
      .populate('course', 'title code')
      .populate('topic', 'title')
      .lean();
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });

    await ensureCourseAccess(assessment.course._id, req.user);

    if (req.user.role === 'student') {
      if (assessment.status !== 'published') {
        return res.status(403).json({ success: false, message: 'This assessment is not currently available.' });
      }
      // Never expose questions/answers on metadata view
      const { questions: _q, ...safeAssessment } = assessment;
      const [myAttempt, myResult] = await Promise.all([
        AssessmentAttempt.findOne({ assessment: assessment._id, student: req.user._id }).select('-answers').lean(),
        AssessmentResult.findOne({ assessment: assessment._id, student: req.user._id }).select('-answersDetail').lean(),
      ]);
      return res.json({
        success: true,
        data: { ...safeAssessment, myAttempt, myResult },
      });
    }

    const fullQuestions = await Question.find({ _id: { $in: assessment.questions || [] } })
      .populate('topic', 'title')
      .lean();

    res.json({ success: true, data: { ...assessment, questions: fullQuestions } });
  } catch (err) {
    next(err);
  }
};

exports.createAssessment = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      course,
      topic = null,
      subtopic = '',
      durationMinutes = 15,
      passingMarks = 0,
      difficulty = 'Medium',
      questions = [],
      instructions,
      availableFrom = null,
      availableUntil = null,
    } = req.body;

    const fromDate = availableFrom ? new Date(availableFrom) : null;
    const untilDate = availableUntil ? new Date(availableUntil) : null;
    if (fromDate && Number.isNaN(fromDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid opening date/time.' });
    }
    if (untilDate && Number.isNaN(untilDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid closing date/time.' });
    }
    if (fromDate && untilDate && untilDate <= fromDate) {
      return res.status(400).json({
        success: false,
        message: 'Closing time must be later than opening time.',
      });
    }

    await ensureCourseAccess(course, req.user);

    // Only approved questions may be attached to an assessment
    const validQuestions = questions.length
      ? await Question.find({ _id: { $in: questions }, course, status: 'approved' }).lean()
      : [];

    const totalMarks = validQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);

    const assessment = await Assessment.create({
      title,
      description,
      course,
      topic: topic || null,
      subtopic,
      durationMinutes: Number(durationMinutes) || 15,
      totalMarks,
      passingMarks: Math.min(Number(passingMarks) || 0, totalMarks || Number(passingMarks) || 0),
      questionCount: validQuestions.length,
      difficulty,
      questions: validQuestions.map((q) => q._id),
      status: 'draft',
      resultsReleased: false,
      availableFrom: fromDate,
      availableUntil: untilDate,
      ...(instructions ? { instructions } : {}),
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'assessment_created',
      entityType: 'Assessment',
      entityId: assessment._id,
      description: `Created assessment "${assessment.title}" (${validQuestions.length} approved questions)`,
    });

    res.status(201).json({ success: true, message: 'Assessment created as draft.', data: assessment });
  } catch (err) {
    next(err);
  }
};

exports.updateAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    await ensureCourseAccess(assessment.course, req.user);

    const allowed = ['title', 'description', 'topic', 'subtopic', 'durationMinutes', 'passingMarks', 'difficulty', 'instructions', 'resultsReleased'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) assessment[key] = req.body[key];
    }

    if (req.body.availableFrom !== undefined) {
      assessment.availableFrom = req.body.availableFrom ? new Date(req.body.availableFrom) : null;
    }
    if (req.body.availableUntil !== undefined) {
      assessment.availableUntil = req.body.availableUntil ? new Date(req.body.availableUntil) : null;
    }
    if (
      assessment.availableFrom &&
      assessment.availableUntil &&
      new Date(assessment.availableUntil) <= new Date(assessment.availableFrom)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Closing time must be later than opening time.',
      });
    }

    if (Array.isArray(req.body.questions)) {
      const approved = await Question.find({
        _id: { $in: req.body.questions },
        course: assessment.course,
        status: 'approved',
      }).lean();
      assessment.questions = approved.map((q) => q._id);
      assessment.questionCount = approved.length;
      assessment.totalMarks = approved.reduce((sum, q) => sum + (q.marks || 1), 0);
      if (assessment.passingMarks > assessment.totalMarks) {
        assessment.passingMarks = Math.ceil(assessment.totalMarks * 0.5);
      }
    }

    await assessment.save();
    res.json({ success: true, message: 'Assessment updated.', data: assessment });
  } catch (err) {
    next(err);
  }
};

exports.publishAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    await ensureCourseAccess(assessment.course, req.user);

    const targetStatus = req.body.status === 'draft' ? 'draft' : 'published';

    if (targetStatus === 'published') {
      const approvedCount = await Question.countDocuments({
        _id: { $in: assessment.questions },
        status: 'approved',
      });
      if (approvedCount === 0) {
        return res.status(400).json({
          success: false,
          message: 'Add at least one instructor-approved question before publishing this assessment.',
        });
      }
      assessment.publishedAt = new Date();
    }

    assessment.status = targetStatus;
    await assessment.save();

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: targetStatus === 'published' ? 'assessment_published' : 'assessment_unpublished',
      entityType: 'Assessment',
      entityId: assessment._id,
      description: `${targetStatus === 'published' ? 'Published' : 'Unpublished'} assessment "${assessment.title}"`,
    });

    res.json({
      success: true,
      message: targetStatus === 'published' ? 'Assessment published!' : 'Assessment moved back to draft.',
      data: assessment,
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleResultsRelease = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    await ensureCourseAccess(assessment.course, req.user);

    assessment.resultsReleased = req.body.resultsReleased !== undefined
      ? Boolean(req.body.resultsReleased)
      : !assessment.resultsReleased;
    await assessment.save();

    res.json({
      success: true,
      message: assessment.resultsReleased
        ? 'Correct answers & explanations are now released to students.'
        : 'Correct answers are now hidden from students.',
      data: assessment,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    await ensureCourseAccess(assessment.course, req.user);

    await Promise.all([
      AssessmentAttempt.deleteMany({ assessment: assessment._id }),
      AssessmentResult.deleteMany({ assessment: assessment._id }),
      assessment.deleteOne(),
    ]);

    res.json({ success: true, message: 'Assessment deleted.' });
  } catch (err) {
    next(err);
  }
};

/**
 * Student starts or resumes an assessment attempt.
 * Timer timestamps (startedAt, expiresAt) are stored strictly on the backend.
 * Correct answers and explanations are NEVER returned here.
 */
exports.startAttempt = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id).populate('course', 'title code');
    if (!assessment || assessment.status !== 'published') {
      return res.status(404).json({ success: false, message: 'Published assessment not found.' });
    }

    const enrolled = await Enrollment.findOne({
      student: req.user._id,
      course: assessment.course._id,
      $or: [{ status: 'approved' }, { status: { $exists: false } }],
    });
    if (!enrolled) {
      return res.status(403).json({ success: false, message: 'You are not enrolled in this course.' });
    }

    let attempt = await AssessmentAttempt.findOne({
      assessment: assessment._id,
      student: req.user._id,
    });

    if (attempt && (attempt.status === 'submitted' || attempt.status === 'expired')) {
      const existingResult = await AssessmentResult.findOne({ attempt: attempt._id });
      return res.status(409).json({
        success: false,
        message: 'You have already submitted this assessment. Duplicate attempts are not allowed.',
        resultId: existingResult?._id || null,
      });
    }

    if (!attempt) {
      const nowMs = Date.now();
      if (assessment.availableFrom && nowMs < new Date(assessment.availableFrom).getTime()) {
        return res.status(403).json({
          success: false,
          message: `This exam is not open yet. It opens on ${new Date(assessment.availableFrom).toLocaleString()}.`,
        });
      }
      if (assessment.availableUntil && nowMs >= new Date(assessment.availableUntil).getTime()) {
        return res.status(403).json({
          success: false,
          message: `This exam window closed on ${new Date(assessment.availableUntil).toLocaleString()}.`,
        });
      }

      const startedAt = new Date(nowMs);
      let expiresMs = startedAt.getTime() + assessment.durationMinutes * 60 * 1000;
      if (assessment.availableUntil) {
        expiresMs = Math.min(expiresMs, new Date(assessment.availableUntil).getTime());
      }
      attempt = await AssessmentAttempt.create({
        assessment: assessment._id,
        student: req.user._id,
        startedAt,
        expiresAt: new Date(expiresMs),
        status: 'in_progress',
        answers: [],
      });
    }

    // If timer already expired on the backend, auto-submit immediately
    const now = Date.now();
    const expiresMs = new Date(attempt.expiresAt).getTime();
    if (now >= expiresMs) {
      const { result } = await gradeAttempt(attempt._id, { autoSubmitted: true });
      return res.status(200).json({
        success: true,
        autoSubmitted: true,
        message: 'Time has expired. Your assessment has been automatically submitted.',
        resultId: result._id,
      });
    }

    // Fetch questions WITHOUT correctAnswerIndex or explanation
    const questions = await Question.find({ _id: { $in: assessment.questions } })
      .select('questionText options difficulty marks topic subtopic')
      .populate('topic', 'title')
      .lean();

    const qMap = new Map(questions.map((q) => [String(q._id), q]));
    const orderedQuestions = assessment.questions.map((id) => qMap.get(String(id))).filter(Boolean);

    res.json({
      success: true,
      data: {
        attemptId: attempt._id,
        assessment: {
          _id: assessment._id,
          title: assessment.title,
          description: assessment.description,
          course: assessment.course,
          durationMinutes: assessment.durationMinutes,
          totalMarks: assessment.totalMarks,
          passingMarks: assessment.passingMarks,
          instructions: assessment.instructions,
        },
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        serverNow: new Date(),
        remainingSeconds: Math.max(0, Math.floor((expiresMs - now) / 1000)),
        savedAnswers: attempt.answers,
        questions: orderedQuestions,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.saveAttemptProgress = async (req, res, next) => {
  try {
    const attempt = await AssessmentAttempt.findOne({
      assessment: req.params.id,
      student: req.user._id,
    });
    if (!attempt) return res.status(404).json({ success: false, message: 'Active attempt not found.' });
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({ success: false, message: 'Attempt has already been submitted.' });
    }
    if (Date.now() >= new Date(attempt.expiresAt).getTime()) {
      const { result } = await gradeAttempt(attempt._id, { autoSubmitted: true });
      return res.status(409).json({
        success: false,
        autoSubmitted: true,
        message: 'Assessment time expired and was auto-submitted.',
        resultId: result._id,
      });
    }

    const { questionId, selectedOptionIndex } = req.body;
    const idx =
      selectedOptionIndex === null || selectedOptionIndex === undefined
        ? null
        : Number(selectedOptionIndex);

    const existingIdx = attempt.answers.findIndex((a) => String(a.question) === String(questionId));
    if (existingIdx >= 0) {
      attempt.answers[existingIdx].selectedOptionIndex = idx;
      attempt.answers[existingIdx].answeredAt = new Date();
    } else {
      attempt.answers.push({ question: questionId, selectedOptionIndex: idx, answeredAt: new Date() });
    }
    await attempt.save();

    res.json({
      success: true,
      serverNow: new Date(),
      remainingSeconds: Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)),
    });
  } catch (err) {
    next(err);
  }
};

exports.submitAttempt = async (req, res, next) => {
  try {
    const attempt = await AssessmentAttempt.findOne({
      assessment: req.params.id,
      student: req.user._id,
    });
    if (!attempt) return res.status(404).json({ success: false, message: 'Attempt not found.' });

    const existingResult = await AssessmentResult.findOne({ attempt: attempt._id });
    if (existingResult) {
      return res.status(409).json({
        success: false,
        message: 'Assessment already submitted. Duplicate submissions are prevented.',
        resultId: existingResult._id,
      });
    }

    const isExpired = Date.now() >= new Date(attempt.expiresAt).getTime();
    const { result } = await gradeAttempt(attempt._id, {
      submittedAnswers: req.body.answers || null,
      autoSubmitted: isExpired || Boolean(req.body.autoSubmitted),
    });

    const assessmentDoc = await Assessment.findById(attempt.assessment).select('resultsReleased').lean();
    const isReleased = Boolean(assessmentDoc?.resultsReleased);

    res.status(201).json({
      success: true,
      message: isReleased
        ? isExpired
          ? 'Time expired — your assessment was automatically graded.'
          : 'Assessment submitted and graded successfully!'
        : isExpired
        ? 'Time expired — your assessment was automatically submitted. Results will be shown once released by the instructor.'
        : 'Assessment submitted successfully! Results and answer key will be shown once released by the instructor.',
      resultId: result._id,
      data: isReleased
        ? {
            _id: result._id,
            resultsReleased: true,
            percentage: result.percentage,
            passed: result.passed,
            obtainedMarks: result.obtainedMarks,
            totalMarks: result.totalMarks,
          }
        : {
            _id: result._id,
            resultsReleased: false,
          },
    });
  } catch (err) {
    next(err);
  }
};

exports.getResult = async (req, res, next) => {
  try {
    const result = await AssessmentResult.findById(req.params.resultId)
      .populate('assessment', 'title durationMinutes passingMarks totalMarks resultsReleased course')
      .populate('course', 'title code')
      .populate('student', 'name email studentId')
      .lean();

    if (!result) return res.status(404).json({ success: false, message: 'Result not found.' });

    if (req.user.role === 'student' && String(result.student._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot view another student\'s result.' });
    }
    if (req.user.role === 'instructor') {
      await ensureCourseAccess(result.course._id, req.user);
    }

    const resultsReleased = Boolean(result.assessment?.resultsReleased);
    const canRevealAnswers = req.user.role !== 'student' || resultsReleased;

    if (!canRevealAnswers) {
      return res.json({
        success: true,
        data: {
          _id: result._id,
          assessment: result.assessment,
          course: result.course,
          student: result.student,
          totalQuestions: result.totalQuestions,
          gradedAt: result.gradedAt,
          resultsReleased: false,
          canRevealAnswers: false,
          questionReview: null,
        },
      });
    }

    let questionReview = null;
    const qIds = result.answersDetail.map((d) => d.question);
    const questions = await Question.find({ _id: { $in: qIds } })
      .populate('topic', 'title')
      .lean();
    const qMap = new Map(questions.map((q) => [String(q._id), q]));

    questionReview = result.answersDetail.map((detail) => {
      const q = qMap.get(String(detail.question));
      return {
        questionId: detail.question,
        questionText: q?.questionText || 'Question removed',
        options: q?.options || [],
        correctAnswerIndex: q?.correctAnswerIndex,
        explanation: q?.explanation || '',
        topicTitle: q?.topic?.title || 'General',
        selectedOptionIndex: detail.selectedOptionIndex,
        isCorrect: detail.isCorrect,
        marksAwarded: detail.marksAwarded,
      };
    });

    res.json({
      success: true,
      data: {
        ...result,
        answersDetail: undefined,
        resultsReleased,
        canRevealAnswers: true,
        questionReview,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.listMyResults = async (req, res, next) => {
  try {
    const { courseId, fromDate, toDate } = req.query;
    const filter = { student: req.user._id };
    if (courseId) filter.course = courseId;
    if (fromDate || toDate) {
      filter.gradedAt = {};
      if (fromDate) filter.gradedAt.$gte = new Date(fromDate);
      if (toDate) filter.gradedAt.$lte = new Date(new Date(toDate).setHours(23, 59, 59, 999));
    }

    const results = await AssessmentResult.find(filter)
      .select('-answersDetail')
      .populate('assessment', 'title durationMinutes resultsReleased')
      .populate('course', 'title code')
      .sort({ gradedAt: -1 })
      .lean();

    const sanitized = results.map((r) => {
      const released = Boolean(r.assessment?.resultsReleased);
      if (released) {
        return { ...r, resultsReleased: true };
      }
      return {
        _id: r._id,
        assessment: r.assessment,
        course: r.course,
        totalQuestions: r.totalQuestions,
        gradedAt: r.gradedAt,
        resultsReleased: false,
      };
    });

    res.json({ success: true, data: sanitized });
  } catch (err) {
    next(err);
  }
};

exports.listAssessmentSubmissions = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    await ensureCourseAccess(assessment.course, req.user);

    const results = await AssessmentResult.find({ assessment: assessment._id })
      .select('-answersDetail')
      .populate('student', 'name email studentId department')
      .sort({ percentage: -1, gradedAt: -1 })
      .lean();

    res.json({ success: true, data: results });
  } catch (err) {
    next(err);
  }
};
