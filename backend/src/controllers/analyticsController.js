const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assessment = require('../models/Assessment');
const AssessmentResult = require('../models/AssessmentResult');
const Recommendation = require('../models/Recommendation');
const Activity = require('../models/Activity');
const { toCsv } = require('../utils/csv');
const { WEAK_TOPIC_THRESHOLD } = require('../services/recommendationService');

exports.getAdminAnalytics = async (_req, res, next) => {
  try {
    const [
      totalStudents,
      totalInstructors,
      totalCourses,
      activeCourses,
      totalAssessments,
      totalResults,
      recentActivities,
      courseStats,
      resultSummary,
      instructorActivity,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'instructor' }),
      Course.countDocuments(),
      Course.countDocuments({ isActive: true }),
      Assessment.countDocuments(),
      AssessmentResult.countDocuments(),
      Activity.find().sort({ createdAt: -1 }).limit(12).populate('user', 'name role').lean(),
      Course.aggregate([
        {
          $lookup: {
            from: 'enrollments',
            localField: '_id',
            foreignField: 'course',
            as: 'enrollments',
          },
        },
        {
          $lookup: {
            from: 'assessmentresults',
            localField: '_id',
            foreignField: 'course',
            as: 'results',
          },
        },
        {
          $project: {
            title: 1,
            code: 1,
            isActive: 1,
            enrolledStudents: { $size: '$enrollments' },
            submissions: { $size: '$results' },
            avgScore: {
              $cond: [
                { $gt: [{ $size: '$results' }, 0] },
                { $round: [{ $avg: '$results.percentage' }, 0] },
                0,
              ],
            },
          },
        },
        { $sort: { enrolledStudents: -1 } },
      ]),
      AssessmentResult.aggregate([
        {
          $group: {
            _id: null,
            avgScore: { $avg: '$percentage' },
            passCount: { $sum: { $cond: ['$passed', 1, 0] } },
            failCount: { $sum: { $cond: ['$passed', 0, 1] } },
          },
        },
      ]),
      Activity.aggregate([
        { $match: { role: 'instructor' } },
        { $group: { _id: '$user', actions: { $sum: 1 } } },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'instructor',
          },
        },
        { $unwind: '$instructor' },
        { $project: { name: '$instructor.name', email: '$instructor.email', actions: 1 } },
        { $sort: { actions: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const summary = resultSummary[0] || { avgScore: 0, passCount: 0, failCount: 0 };
    const passRate = totalResults > 0 ? Math.round((summary.passCount / totalResults) * 100) : 0;

    res.json({
      success: true,
      data: {
        overview: {
          totalStudents,
          totalInstructors,
          totalCourses,
          activeCourses,
          totalAssessments,
          totalSubmissions: totalResults,
          avgPlatformScore: Math.round(summary.avgScore || 0),
          passRate,
        },
        passFailDistribution: [
          { name: 'Passed', value: summary.passCount },
          { name: 'Failed', value: summary.failCount },
        ],
        coursePerformance: courseStats,
        instructorActivity,
        recentActivities,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getInstructorAnalytics = async (req, res, next) => {
  try {
    const courseFilter =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ instructor: req.user._id }, { createdBy: req.user._id }] };

    const courses = await Course.find(courseFilter).lean();
    const courseIds = courses.map((c) => c._id);

    const [enrollments, assessments, results] = await Promise.all([
      Enrollment.find({
        course: { $in: courseIds },
        $or: [{ status: 'approved' }, { status: { $exists: false } }],
      }).lean(),
      Assessment.find({ course: { $in: courseIds } }).select('title course status totalMarks passingMarks').lean(),
      AssessmentResult.find({ course: { $in: courseIds } })
        .populate('student', 'name email studentId')
        .populate('assessment', 'title')
        .populate('course', 'title code')
        .sort({ gradedAt: -1 })
        .lean(),
    ]);

    const uniqueStudents = new Set(enrollments.map((e) => String(e.student))).size;
    const avgScore =
      results.length > 0
        ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length)
        : 0;
    const passCount = results.filter((r) => r.passed).length;
    const failCount = results.length - passCount;
    const passPercentage = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;

    // Course-wise performance
    const coursePerformance = courses.map((c) => {
      const cResults = results.filter((r) => r.course && String(r.course._id || r.course) === String(c._id));
      const cEnrolled = enrollments.filter((e) => e.course && String(e.course) === String(c._id)).length;
      const cAvg =
        cResults.length > 0
          ? Math.round(cResults.reduce((s, r) => s + r.percentage, 0) / cResults.length)
          : 0;
      return {
        courseId: c._id,
        title: c.title,
        code: c.code,
        enrolled: cEnrolled,
        submissions: cResults.length,
        avgScore: cAvg,
      };
    });

    // Assessment-wise average scores & completion rate
    const assessmentPerformance = assessments.map((a) => {
      const aResults = results.filter((r) => r.assessment && String(r.assessment._id || r.assessment) === String(a._id));
      const courseEnrolled = enrollments.filter((e) => e.course && String(e.course) === String(a.course)).length;
      return {
        assessmentId: a._id,
        title: a.title,
        status: a.status,
        submissions: aResults.length,
        avgScore:
          aResults.length > 0
            ? Math.round(aResults.reduce((s, r) => s + r.percentage, 0) / aResults.length)
            : 0,
        completionRate:
          courseEnrolled > 0 ? Math.round((aResults.length / courseEnrolled) * 100) : 0,
      };
    });

    // Topic-wise performance & weak topics
    const topicMap = new Map();
    for (const r of results) {
      for (const tb of r.topicBreakdown || []) {
        const key = String(tb.topic);
        const cur = topicMap.get(key) || { topicId: key, topicTitle: tb.topicTitle, total: 0, correct: 0 };
        cur.total += tb.total;
        cur.correct += tb.correct;
        topicMap.set(key, cur);
      }
    }
    const topicPerformance = Array.from(topicMap.values())
      .map((t) => ({
        ...t,
        percentage: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
        isWeak: t.total > 0 && Math.round((t.correct / t.total) * 100) < WEAK_TOPIC_THRESHOLD,
      }))
      .sort((a, b) => a.percentage - b.percentage);

    // Student ranking
    const studentAgg = new Map();
    for (const r of results) {
      if (!r.student) continue;
      const sid = String(r.student._id);
      const cur = studentAgg.get(sid) || {
        studentId: sid,
        name: r.student.name,
        email: r.student.email,
        rollId: r.student.studentId,
        attempts: 0,
        totalPct: 0,
        passedCount: 0,
      };
      cur.attempts += 1;
      cur.totalPct += r.percentage;
      if (r.passed) cur.passedCount += 1;
      studentAgg.set(sid, cur);
    }
    const studentRanking = Array.from(studentAgg.values())
      .map((s) => ({
        ...s,
        avgScore: Math.round(s.totalPct / s.attempts),
      }))
      .sort((a, b) => b.avgScore - a.avgScore);

    res.json({
      success: true,
      data: {
        overview: {
          assignedCourses: courses.length,
          totalStudents: uniqueStudents,
          totalAssessments: assessments.length,
          totalSubmissions: results.length,
          avgScore,
          passPercentage,
          failPercentage: results.length > 0 ? 100 - passPercentage : 0,
        },
        passFailDistribution: [
          { name: 'Passed', value: passCount },
          { name: 'Failed', value: failCount },
        ],
        coursePerformance,
        assessmentPerformance,
        topicPerformance,
        weakTopics: topicPerformance.filter((t) => t.isWeak),
        studentRanking,
        recentResults: results.slice(0, 10),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getStudentAnalytics = async (req, res, next) => {
  try {
    const studentId =
      req.params.studentId && req.user.role !== 'student' ? req.params.studentId : req.user._id;

    const [enrollments, allResults, recommendations] = await Promise.all([
      Enrollment.find({
        student: studentId,
        $or: [{ status: 'approved' }, { status: { $exists: false } }],
      }).populate('course', 'title code thumbnailColor').lean(),
      AssessmentResult.find({ student: studentId })
        .populate('assessment', 'title resultsReleased')
        .populate('course', 'title code')
        .sort({ gradedAt: 1 })
        .lean(),
      Recommendation.find({ student: studentId, status: { $in: ['active', 'viewed'] } })
        .populate('material', 'title type externalUrl fileUrl')
        .populate('course', 'title code')
        .sort({ scorePercent: 1 })
        .lean(),
    ]);

    // Only show marks/analytics from released assessments to students
    const results =
      req.user.role === 'student'
        ? allResults.filter((r) => Boolean(r.assessment?.resultsReleased))
        : allResults;

    const recentResults = [...allResults]
      .reverse()
      .slice(0, 6)
      .map((r) => {
        const released = Boolean(r.assessment?.resultsReleased) || req.user.role !== 'student';
        if (released) return { ...r, resultsReleased: true };
        return {
          _id: r._id,
          assessment: r.assessment,
          course: r.course,
          totalQuestions: r.totalQuestions,
          gradedAt: r.gradedAt,
          resultsReleased: false,
        };
      });

    const enrolledCourseIds = enrollments.map((e) => e.course._id);
    const availableAssessmentsCount = await Assessment.countDocuments({
      course: { $in: enrolledCourseIds },
      status: 'published',
    });

    const overallScore =
      results.length > 0
        ? Math.round(results.reduce((s, r) => s + r.percentage, 0) / results.length)
        : 0;

    // Progress over time
    const progressTimeline = results.map((r) => ({
      date: new Date(r.gradedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      assessment: r.assessment?.title || 'Assessment',
      score: r.percentage,
    }));

    // Course-wise scores
    const courseScores = enrollments.map((e) => {
      const cResults = results.filter((r) => String(r.course._id) === String(e.course._id));
      const avg =
        cResults.length > 0
          ? Math.round(cResults.reduce((s, r) => s + r.percentage, 0) / cResults.length)
          : 0;
      return {
        courseId: e.course._id,
        title: e.course.title,
        code: e.course.code,
        avgScore: avg,
        progressPercent: e.progressPercent || 0,
        completedAssessments: cResults.length,
      };
    });

    // Topic-wise performance
    const topicAgg = new Map();
    for (const r of results) {
      for (const tb of r.topicBreakdown || []) {
        const key = String(tb.topic);
        const cur = topicAgg.get(key) || { topicId: key, topicTitle: tb.topicTitle, total: 0, correct: 0 };
        cur.total += tb.total;
        cur.correct += tb.correct;
        topicAgg.set(key, cur);
      }
    }

    const topicPerformance = Array.from(topicAgg.values())
      .map((t) => ({
        ...t,
        percentage: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
      }))
      .sort((a, b) => a.percentage - b.percentage);

    const weakTopics = topicPerformance.filter((t) => t.percentage < WEAK_TOPIC_THRESHOLD);
    const strongTopics = topicPerformance.filter((t) => t.percentage >= 70);

    res.json({
      success: true,
      data: {
        overview: {
          enrolledCourses: enrollments.length,
          availableAssessments: availableAssessmentsCount,
          completedAssessments: results.length,
          overallScore,
          activeRecommendations: recommendations.length,
          avgLearningProgress:
            enrollments.length > 0
              ? Math.round(enrollments.reduce((s, e) => s + (e.progressPercent || 0), 0) / enrollments.length)
              : 0,
        },
        progressTimeline,
        courseScores,
        topicPerformance,
        weakTopics,
        strongTopics,
        recommendations,
        recentResults,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.exportReportCsv = async (req, res, next) => {
  try {
    const { type = 'students' } = req.query;

    if (type === 'courses') {
      const courses = await Course.find().populate('instructor', 'name').lean();
      const rows = [];
      for (const c of courses) {
        const [enrolled, resList] = await Promise.all([
          Enrollment.countDocuments({ course: c._id }),
          AssessmentResult.find({ course: c._id }).select('percentage passed').lean(),
        ]);
        const avg =
          resList.length > 0
            ? Math.round(resList.reduce((s, r) => s + r.percentage, 0) / resList.length)
            : 0;
        const passRate =
          resList.length > 0
            ? Math.round((resList.filter((r) => r.passed).length / resList.length) * 100)
            : 0;
        rows.push([c.code, c.title, c.instructor?.name || 'Unassigned', enrolled, resList.length, `${avg}%`, `${passRate}%`]);
      }
      const csv = toCsv(
        ['Course Code', 'Course Title', 'Instructor', 'Enrolled Students', 'Submissions', 'Avg Score', 'Pass Rate'],
        rows
      );
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="edutrack-course-report.csv"');
      return res.send(csv);
    }

    if (type === 'topics') {
      const results = await AssessmentResult.find().lean();
      const map = new Map();
      for (const r of results) {
        for (const tb of r.topicBreakdown || []) {
          const k = tb.topicTitle;
          const cur = map.get(k) || { total: 0, correct: 0 };
          cur.total += tb.total;
          cur.correct += tb.correct;
          map.set(k, cur);
        }
      }
      const rows = Array.from(map.entries()).map(([title, s]) => {
        const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
        return [title, s.total, s.correct, `${pct}%`, pct < WEAK_TOPIC_THRESHOLD ? 'Needs Attention' : 'On Track'];
      });
      const csv = toCsv(['Topic', 'Total Answered', 'Correct', 'Accuracy', 'Status'], rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="edutrack-topic-report.csv"');
      return res.send(csv);
    }

    // Default: student performance results CSV
    const results = await AssessmentResult.find()
      .populate('student', 'name email studentId')
      .populate('course', 'title code')
      .populate('assessment', 'title')
      .sort({ gradedAt: -1 })
      .lean();

    const rows = results.map((r) => [
      r.student?.studentId || '',
      r.student?.name || '',
      r.student?.email || '',
      r.course?.title || '',
      r.assessment?.title || '',
      `${r.obtainedMarks}/${r.totalMarks}`,
      `${r.percentage}%`,
      r.passed ? 'Pass' : 'Fail',
      new Date(r.gradedAt).toISOString().split('T')[0],
    ]);

    const csv = toCsv(
      ['Student ID', 'Name', 'Email', 'Course', 'Assessment', 'Marks', 'Percentage', 'Status', 'Date'],
      rows
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="edutrack-student-results.csv"');
    return res.send(csv);
  } catch (err) {
    next(err);
  }
};
