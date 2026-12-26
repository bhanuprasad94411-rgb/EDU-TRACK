const LearningMaterial = require('../models/LearningMaterial');
const Recommendation = require('../models/Recommendation');
const AssessmentResult = require('../models/AssessmentResult');

const WEAK_TOPIC_THRESHOLD = 50;

/**
 * Recompute personalized recommendations for a student in a specific course
 * based on their latest cumulative topic-wise performance.
 * Rule:
 *   - Topic average < 50%  -> recommend ONLY materials belonging to that topic.
 *   - Topic average >= 50% -> resolve any existing active/viewed recommendations for that topic.
 */
const updateRecommendationsForStudent = async (studentId, courseId, topicBreakdown = []) => {
  // Compute latest cumulative topic scores across all results for this student & course
  const allResults = await AssessmentResult.find({ student: studentId, course: courseId }).lean();
  const topicStats = new Map();

  for (const res of allResults) {
    for (const tb of res.topicBreakdown || []) {
      const tid = String(tb.topic);
      const prev = topicStats.get(tid) || { topicTitle: tb.topicTitle, total: 0, correct: 0 };
      prev.total += tb.total;
      prev.correct += tb.correct;
      prev.topicTitle = tb.topicTitle || prev.topicTitle;
      topicStats.set(tid, prev);
    }
  }

  // Also ensure any topic passed in topicBreakdown is evaluated
  for (const tb of topicBreakdown) {
    const tid = String(tb.topic);
    if (!topicStats.has(tid)) {
      topicStats.set(tid, { topicTitle: tb.topicTitle, total: tb.total, correct: tb.correct });
    }
  }

  let createdOrUpdated = 0;

  for (const [topicId, stats] of topicStats.entries()) {
    const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

    if (pct < WEAK_TOPIC_THRESHOLD) {
      const materials = await LearningMaterial.find({ course: courseId, topic: topicId }).lean();
      for (const mat of materials) {
        const message = `You scored ${pct}% in "${stats.topicTitle}". Reviewing "${mat.title}" is recommended to strengthen this topic.`;
        await Recommendation.findOneAndUpdate(
          { student: studentId, topic: topicId, material: mat._id },
          {
            $set: {
              course: courseId,
              topicTitle: stats.topicTitle,
              scorePercent: pct,
              message,
              resolvedAt: null,
            },
            $setOnInsert: { status: 'active', viewedAt: null },
          },
          { upsert: true, new: true }
        );
        // If previously resolved, re-activate
        await Recommendation.updateOne(
          { student: studentId, topic: topicId, material: mat._id, status: 'resolved' },
          { $set: { status: 'active', resolvedAt: null } }
        );
        createdOrUpdated += 1;
      }
    } else {
      // Mark previously active/viewed recommendations for this topic as resolved
      await Recommendation.updateMany(
        {
          student: studentId,
          course: courseId,
          topic: topicId,
          status: { $in: ['active', 'viewed'] },
        },
        {
          $set: {
            scorePercent: pct,
            status: 'resolved',
            resolvedAt: new Date(),
            message: `Great improvement! You now have ${pct}% in "${stats.topicTitle}".`,
          },
        }
      );
    }
  }

  return createdOrUpdated;
};

/**
 * When a new learning material is added for a topic, automatically recommend it
 * to students who are currently below 50% in that topic.
 */
const syncMaterialToWeakStudents = async (material) => {
  const existingWeak = await Recommendation.distinct('student', {
    course: material.course,
    topic: material.topic,
    status: { $in: ['active', 'viewed'] },
  });

  if (existingWeak.length === 0) return 0;

  for (const studentId of existingWeak) {
    const sample = await Recommendation.findOne({
      student: studentId,
      course: material.course,
      topic: material.topic,
    }).lean();

    if (!sample) continue;
    await Recommendation.findOneAndUpdate(
      { student: studentId, topic: material.topic, material: material._id },
      {
        $setOnInsert: {
          course: material.course,
          topicTitle: sample.topicTitle,
          scorePercent: sample.scorePercent,
          message: `You scored ${sample.scorePercent}% in "${sample.topicTitle}". Reviewing "${material.title}" is recommended to strengthen this topic.`,
          status: 'active',
        },
      },
      { upsert: true }
    );
  }
  return existingWeak.length;
};

module.exports = {
  WEAK_TOPIC_THRESHOLD,
  updateRecommendationsForStudent,
  syncMaterialToWeakStudents,
};
