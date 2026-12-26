const Assessment = require('../models/Assessment');
const AssessmentAttempt = require('../models/AssessmentAttempt');
const AssessmentResult = require('../models/AssessmentResult');
const { updateRecommendationsForStudent } = require('./recommendationService');
const { logActivity } = require('../utils/activityLogger');

/**
 * Grade an attempt securely on the backend.
 * Idempotent: returns existing AssessmentResult if already graded.
 */
const gradeAttempt = async (attemptId, { submittedAnswers = null, autoSubmitted = false } = {}) => {
  const attempt = await AssessmentAttempt.findById(attemptId);
  if (!attempt) {
    const err = new Error('Assessment attempt not found.');
    err.statusCode = 404;
    throw err;
  }

  // Prevent duplicate grading / duplicate result records
  const existingResult = await AssessmentResult.findOne({ attempt: attempt._id });
  if (existingResult) {
    return { attempt, result: existingResult, alreadyGraded: true };
  }

  const assessment = await Assessment.findById(attempt.assessment).populate({
    path: 'questions',
    populate: { path: 'topic', select: 'title' },
  });

  if (!assessment) {
    const err = new Error('Associated assessment not found.');
    err.statusCode = 404;
    throw err;
  }

  // Build answer lookup map from either incoming payload (validated) or saved progress
  const answerMap = new Map();
  for (const saved of attempt.answers || []) {
    answerMap.set(String(saved.question), saved.selectedOptionIndex);
  }

  if (Array.isArray(submittedAnswers)) {
    const validQuestionIds = new Set(assessment.questions.map((q) => String(q._id)));
    for (const item of submittedAnswers) {
      const qId = String(item.questionId || item.question || '');
      if (!validQuestionIds.has(qId)) continue;
      const idx =
        item.selectedOptionIndex === null || item.selectedOptionIndex === undefined || item.selectedOptionIndex === ''
          ? null
          : Number(item.selectedOptionIndex);
      if (idx === null || (Number.isInteger(idx) && idx >= 0 && idx <= 3)) {
        answerMap.set(qId, idx);
      }
    }
  }

  // Persist final sanitized answers on attempt
  const finalAnswers = [];
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let totalMarks = 0;
  let obtainedMarks = 0;
  const answersDetail = [];
  const topicAgg = new Map();

  for (const q of assessment.questions) {
    const qId = String(q._id);
    const marks = q.marks || 1;
    totalMarks += marks;

    const selected = answerMap.has(qId) ? answerMap.get(qId) : null;
    if (selected !== null && selected !== undefined) {
      finalAnswers.push({ question: q._id, selectedOptionIndex: selected, answeredAt: new Date() });
    }

    const isCorrect = selected !== null && selected !== undefined && Number(selected) === Number(q.correctAnswerIndex);
    if (selected === null || selected === undefined) {
      unansweredCount += 1;
    } else if (isCorrect) {
      correctCount += 1;
      obtainedMarks += marks;
    } else {
      incorrectCount += 1;
    }

    answersDetail.push({
      question: q._id,
      selectedOptionIndex: selected,
      isCorrect,
      marksAwarded: isCorrect ? marks : 0,
    });

    const topicId = q.topic?._id ? String(q.topic._id) : String(q.topic);
    const topicTitle = q.topic?.title || 'General';
    const cur = topicAgg.get(topicId) || { topic: topicId, topicTitle, total: 0, correct: 0 };
    cur.total += 1;
    if (isCorrect) cur.correct += 1;
    topicAgg.set(topicId, cur);
  }

  const topicBreakdown = Array.from(topicAgg.values()).map((t) => ({
    topic: t.topic,
    topicTitle: t.topicTitle,
    total: t.total,
    correct: t.correct,
    percentage: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
  }));

  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 100) : 0;
  const passed = obtainedMarks >= assessment.passingMarks;

  const isExpired = autoSubmitted || Date.now() >= new Date(attempt.expiresAt).getTime();
  attempt.answers = finalAnswers;
  attempt.submittedAt = new Date();
  attempt.status = isExpired && autoSubmitted ? 'expired' : 'submitted';
  attempt.autoSubmitted = Boolean(autoSubmitted);
  await attempt.save();

  const result = await AssessmentResult.create({
    attempt: attempt._id,
    assessment: assessment._id,
    student: attempt.student,
    course: assessment.course,
    totalQuestions: assessment.questions.length,
    correctCount,
    incorrectCount,
    unansweredCount,
    totalMarks,
    obtainedMarks,
    passingMarks: assessment.passingMarks,
    percentage,
    passed,
    topicBreakdown,
    answersDetail,
    gradedAt: new Date(),
  });

  // Trigger mandatory personalized recommendations for topics < 50%
  await updateRecommendationsForStudent(attempt.student, assessment.course, topicBreakdown);

  await logActivity({
    user: attempt.student,
    role: 'student',
    action: autoSubmitted ? 'assessment_auto_submitted' : 'assessment_submitted',
    entityType: 'AssessmentResult',
    entityId: result._id,
    description: `Completed "${assessment.title}" with ${percentage}% (${passed ? 'Pass' : 'Fail'})`,
    metadata: { assessmentId: assessment._id, percentage, passed },
  });

  return { attempt, result, alreadyGraded: false };
};

module.exports = { gradeAttempt };
