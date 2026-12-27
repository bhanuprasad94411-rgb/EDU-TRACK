const LearningMaterial = require('../models/LearningMaterial');
const Recommendation = require('../models/Recommendation');
const AssessmentResult = require('../models/AssessmentResult');
const Question = require('../models/Question');

const WEAK_TOPIC_THRESHOLD = 50;

/**
 * Recompute personalized recommendations for a student in a specific course
 * based on their latest cumulative topic/subtopic performance.
 * Rule:
 *   - Topic average < 50%  -> recommend ONLY materials matching the specific weak
 *     subtopic(s) (or question sourceMaterial). Fall back to parent topic materials
 *     only if no subtopic-specific material exists.
 *   - Topic average >= 50% -> resolve any existing active/viewed recommendations for that topic.
 */
const updateRecommendationsForStudent = async (studentId, courseId, topicBreakdown = []) => {
  // Compute latest cumulative topic scores across all results for this student & course
  const allResults = await AssessmentResult.find({ student: studentId, course: courseId }).lean();
  const topicStats = new Map();
  const subtopicStats = new Map(); // topicId -> Map(subtopicName -> { total, correct })
  const missedSourceMaterials = new Map(); // topicId -> Set(materialId)

  // Collect all question IDs from answersDetail to pinpoint exact subtopics missed
  const allQuestionIds = [];
  for (const res of allResults) {
    for (const d of res.answersDetail || []) {
      if (d.question) allQuestionIds.push(d.question);
    }
  }

  const questionMap = new Map();
  if (allQuestionIds.length > 0) {
    const questions = await Question.find({ _id: { $in: allQuestionIds } })
      .select('topic subtopic sourceMaterial')
      .lean();
    for (const q of questions) {
      questionMap.set(String(q._id), q);
    }
  }

  for (const res of allResults) {
    for (const tb of res.topicBreakdown || []) {
      const tid = String(tb.topic);
      const prev = topicStats.get(tid) || { topicTitle: tb.topicTitle, total: 0, correct: 0 };
      prev.total += tb.total;
      prev.correct += tb.correct;
      prev.topicTitle = tb.topicTitle || prev.topicTitle;
      topicStats.set(tid, prev);
    }

    for (const d of res.answersDetail || []) {
      const q = questionMap.get(String(d.question));
      if (!q) continue;
      const tid = String(q.topic);
      const sub = (q.subtopic || '').trim();
      if (sub) {
        if (!subtopicStats.has(tid)) subtopicStats.set(tid, new Map());
        const sMap = subtopicStats.get(tid);
        const cur = sMap.get(sub) || { total: 0, correct: 0 };
        cur.total += 1;
        if (d.isCorrect) cur.correct += 1;
        sMap.set(sub, cur);
      }
      if (!d.isCorrect && q.sourceMaterial) {
        if (!missedSourceMaterials.has(tid)) missedSourceMaterials.set(tid, new Set());
        missedSourceMaterials.get(tid).add(String(q.sourceMaterial));
      }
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
      // Narrow down to the specific weak subtopic(s) within this topic when available
      const sMap = subtopicStats.get(topicId);
      const weakSubtopics = [];
      if (sMap) {
        for (const [subName, st] of sMap.entries()) {
          const subPct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
          if (subPct < WEAK_TOPIC_THRESHOLD) {
            weakSubtopics.push(subName);
          }
        }
      }

      const sourceMatIds = Array.from(missedSourceMaterials.get(topicId) || []);
      let materials = [];

      if (sourceMatIds.length > 0 || weakSubtopics.length > 0) {
        const orConds = [];
        if (sourceMatIds.length > 0) orConds.push({ _id: { $in: sourceMatIds } });
        if (weakSubtopics.length > 0) {
          orConds.push({ subtopic: { $in: weakSubtopics } });
          orConds.push({ title: { $in: weakSubtopics } });
        }
        materials = await LearningMaterial.find({
          course: courseId,
          topic: topicId,
          $or: orConds,
        }).lean();
      }

      // Fallback only when no specific subtopic/source material matched
      if (materials.length === 0) {
        materials = await LearningMaterial.find({ course: courseId, topic: topicId }).lean();
      }

      const targetMatIds = materials.map((m) => m._id);

      // Remove stale active/viewed recommendations in this topic that are NOT targeted
      if (targetMatIds.length > 0) {
        await Recommendation.deleteMany({
          student: studentId,
          course: courseId,
          topic: topicId,
          status: { $in: ['active', 'viewed'] },
          material: { $nin: targetMatIds },
        });
      }

      const labelText =
        weakSubtopics.length > 0 ? `${stats.topicTitle} (${weakSubtopics.join(', ')})` : stats.topicTitle;

      for (const mat of materials) {
        const specificLabel = mat.subtopic || stats.topicTitle;
        const message = `You scored ${pct}% in "${labelText}". Reviewing "${mat.title}" is recommended to strengthen ${specificLabel}.`;
        await Recommendation.findOneAndUpdate(
          { student: studentId, topic: topicId, material: mat._id },
          {
            $set: {
              course: courseId,
              topicTitle: mat.subtopic || stats.topicTitle,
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
