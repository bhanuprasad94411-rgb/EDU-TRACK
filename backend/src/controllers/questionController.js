const Question = require('../models/Question');
const Course = require('../models/Course');
const Topic = require('../models/Topic');
const LearningMaterial = require('../models/LearningMaterial');
const { generateMCQs } = require('../services/aiService');
const { ensureCourseAccess } = require('./courseController');
const { logActivity } = require('../utils/activityLogger');

exports.listQuestions = async (req, res, next) => {
  try {
    const { courseId, topicId, difficulty, status, source, search = '' } = req.query;
    const filter = {};

    if (req.user.role === 'instructor') {
      const assigned = await Course.distinct('_id', {
        $or: [{ instructor: req.user._id }, { createdBy: req.user._id }],
      });
      filter.course = courseId ? courseId : { $in: assigned };
      if (courseId) await ensureCourseAccess(courseId, req.user);
    } else if (courseId) {
      filter.course = courseId;
    }

    if (topicId) filter.topic = topicId;
    if (difficulty) filter.difficulty = difficulty;
    if (status) filter.status = status;
    if (source) filter.source = source;
    if (search.trim()) {
      filter.questionText = new RegExp(search.trim(), 'i');
    }

    const questions = await Question.find(filter)
      .populate('course', 'title code')
      .populate('topic', 'title')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: questions });
  } catch (err) {
    next(err);
  }
};

exports.createQuestion = async (req, res, next) => {
  try {
    const {
      course,
      topic,
      subtopic = '',
      questionText,
      options,
      correctAnswerIndex,
      explanation = '',
      difficulty = 'Medium',
      marks = 1,
      status,
    } = req.body;

    await ensureCourseAccess(course, req.user);

    // Manual questions added by instructor can be approved immediately; AI always starts as draft
    const question = await Question.create({
      course,
      topic,
      subtopic,
      questionText,
      options,
      correctAnswerIndex: Number(correctAnswerIndex),
      explanation,
      difficulty,
      marks: Number(marks) || 1,
      source: 'manual',
      status: status === 'approved' ? 'approved' : 'draft',
      createdBy: req.user._id,
      approvedBy: status === 'approved' ? req.user._id : null,
      approvedAt: status === 'approved' ? new Date() : null,
    });

    res.status(201).json({ success: true, message: 'Question saved.', data: question });
  } catch (err) {
    next(err);
  }
};

exports.updateQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) return res.status(404).json({ success: false, message: 'Question not found.' });
    await ensureCourseAccess(question.course, req.user);

    const allowed = ['questionText', 'options', 'correctAnswerIndex', 'explanation', 'difficulty', 'marks', 'subtopic', 'topic'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) question[key] = req.body[key];
    }
    await question.save();

    res.json({ success: true, message: 'Question updated.', data: question });
  } catch (err) {
    next(err);
  }
};

exports.approveQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) return res.status(404).json({ success: false, message: 'Question not found.' });
    await ensureCourseAccess(question.course, req.user);

    const { status = 'approved' } = req.body;
    if (!['approved', 'rejected', 'draft'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    question.status = status;
    question.approvedBy = status === 'approved' ? req.user._id : null;
    question.approvedAt = status === 'approved' ? new Date() : null;
    await question.save();

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: `question_${status}`,
      entityType: 'Question',
      entityId: question._id,
      description: `${status === 'approved' ? 'Approved' : 'Updated'} question: "${question.questionText.slice(0, 60)}..."`,
    });

    res.json({ success: true, message: `Question marked as ${status}.`, data: question });
  } catch (err) {
    next(err);
  }
};

exports.deleteQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) return res.status(404).json({ success: false, message: 'Question not found.' });
    await ensureCourseAccess(question.course, req.user);
    await question.deleteOne();
    res.json({ success: true, message: 'Question deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.bulkDeleteQuestions = async (req, res, next) => {
  try {
    const { ids = [] } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'No question IDs provided.' });
    }

    const questions = await Question.find({ _id: { $in: ids } });
    if (questions.length === 0) {
      return res.status(404).json({ success: false, message: 'No matching questions found.' });
    }

    // Verify access to every course represented in the batch
    const uniqueCourseIds = [...new Set(questions.map((q) => String(q.course)))];
    for (const cid of uniqueCourseIds) {
      await ensureCourseAccess(cid, req.user);
    }

    const result = await Question.deleteMany({ _id: { $in: questions.map((q) => q._id) } });
    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'questions_bulk_deleted',
      entityType: 'Question',
      description: `Deleted ${result.deletedCount} question(s) from question bank`,
    });

    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} question(s).`,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    next(err);
  }
};

exports.bulkUpdateQuestionStatus = async (req, res, next) => {
  try {
    const { ids = [], status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'No question IDs provided.' });
    }
    if (!['approved', 'rejected', 'draft'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const questions = await Question.find({ _id: { $in: ids } });
    if (questions.length === 0) {
      return res.status(404).json({ success: false, message: 'No matching questions found.' });
    }

    const uniqueCourseIds = [...new Set(questions.map((q) => String(q.course)))];
    for (const cid of uniqueCourseIds) {
      await ensureCourseAccess(cid, req.user);
    }

    const updateFields =
      status === 'approved'
        ? { status: 'approved', approvedBy: req.user._id, approvedAt: new Date() }
        : { status, approvedBy: null, approvedAt: null };

    const result = await Question.updateMany(
      { _id: { $in: questions.map((q) => q._id) } },
      { $set: updateFields }
    );

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: `questions_bulk_${status}`,
      entityType: 'Question',
      description: `Marked ${result.modifiedCount} question(s) as ${status}`,
    });

    res.json({
      success: true,
      message: `Marked ${questions.length} question(s) as ${status}.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Generate AI MCQs and save them strictly as DRAFT (never auto-published).
 */
exports.generateAIQuestions = async (req, res, next) => {
  try {
    const {
      courseId,
      topicId,
      subtopic = '',
      difficulty = 'Medium',
      count = 3,
      materialId = null,
    } = req.body;

    const course = await ensureCourseAccess(courseId, req.user);
    const topic = await Topic.findById(topicId);
    if (!topic) {
      return res.status(404).json({ success: false, message: 'Selected topic not found.' });
    }

    let materialContext = '';
    if (materialId) {
      const mat = await LearningMaterial.findById(materialId).select('+extractedText');
      if (mat) {
        materialContext = `${mat.title}\n${mat.description}\n${mat.extractedText || ''}`;
      }
    }

    const aiResult = await generateMCQs({
      courseTitle: course.title,
      topicTitle: topic.title,
      subtopic,
      difficulty,
      count,
      materialContext,
    });

    const docs = aiResult.questions.map((q) => ({
      course: course._id,
      topic: topic._id,
      subtopic,
      questionText: q.questionText,
      options: q.options,
      correctAnswerIndex: q.correctAnswerIndex,
      explanation: q.explanation,
      difficulty: q.difficulty,
      marks: 1,
      source: 'ai',
      aiProvider: aiResult.providerUsed,
      sourceMaterial: materialId || null,
      status: 'draft', // NEVER auto-approved or auto-published
      createdBy: req.user._id,
    }));

    const saved = await Question.insertMany(docs);
    const populated = await Question.find({ _id: { $in: saved.map((s) => s._id) } })
      .populate('course', 'title code')
      .populate('topic', 'title')
      .lean();

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'ai_questions_generated',
      entityType: 'Topic',
      entityId: topic._id,
      description: `Generated ${populated.length} draft AI MCQs for "${topic.title}" (${difficulty})`,
      metadata: { provider: aiResult.providerUsed, fallbackUsed: aiResult.fallbackUsed },
    });

    res.status(201).json({
      success: true,
      message: `Generated ${populated.length} draft questions for review.`,
      providerUsed: aiResult.providerUsed,
      fallbackUsed: aiResult.fallbackUsed,
      notice: aiResult.notice || null,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

exports.regenerateSingleQuestion = async (req, res, next) => {
  try {
    const existing = await Question.findById(req.params.id).populate('course', 'title').populate('topic', 'title');
    if (!existing) return res.status(404).json({ success: false, message: 'Question not found.' });
    await ensureCourseAccess(existing.course._id, req.user);

    const aiResult = await generateMCQs({
      courseTitle: existing.course.title,
      topicTitle: existing.topic.title,
      subtopic: existing.subtopic,
      difficulty: existing.difficulty,
      count: 1,
    });

    const fresh = aiResult.questions[0];
    if (!fresh) {
      return res.status(502).json({ success: false, message: 'Failed to regenerate question.' });
    }

    existing.questionText = fresh.questionText;
    existing.options = fresh.options;
    existing.correctAnswerIndex = fresh.correctAnswerIndex;
    existing.explanation = fresh.explanation;
    existing.aiProvider = aiResult.providerUsed;
    existing.status = 'draft';
    existing.approvedBy = null;
    existing.approvedAt = null;
    await existing.save();

    res.json({
      success: true,
      message: 'Question regenerated as draft.',
      providerUsed: aiResult.providerUsed,
      notice: aiResult.notice || null,
      data: existing,
    });
  } catch (err) {
    next(err);
  }
};
