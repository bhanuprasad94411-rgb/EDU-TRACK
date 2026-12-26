const Course = require('../models/Course');
const Topic = require('../models/Topic');
const Enrollment = require('../models/Enrollment');
const LearningMaterial = require('../models/LearningMaterial');
const Assessment = require('../models/Assessment');
const User = require('../models/User');
const { logActivity } = require('../utils/activityLogger');

const APPROVED_FILTER = { $or: [{ status: 'approved' }, { status: { $exists: false } }] };

const ensureCourseAccess = async (courseId, user) => {
  const course = await Course.findById(courseId);
  if (!course) {
    const err = new Error('Course not found.');
    err.statusCode = 404;
    throw err;
  }
  if (user.role === 'admin') return course;
  if (user.role === 'instructor') {
    if (String(course.instructor) !== String(user._id) && String(course.createdBy) !== String(user._id)) {
      const err = new Error('You are not assigned to this course.');
      err.statusCode = 403;
      throw err;
    }
    return course;
  }
  const enrolled = await Enrollment.findOne({
    student: user._id,
    course: course._id,
    ...APPROVED_FILTER,
  });
  if (!enrolled) {
    const err = new Error('Enrollment approval from the course instructor is required to access this course.');
    err.statusCode = 403;
    throw err;
  }
  return course;
};

exports.ensureCourseAccess = ensureCourseAccess;
exports.APPROVED_FILTER = APPROVED_FILTER;

exports.listCourses = async (req, res, next) => {
  try {
    const { search = '', difficulty = '', status = '', category = '' } = req.query;
    const filter = {};

    if (req.user.role === 'instructor') {
      filter.$or = [{ instructor: req.user._id }, { createdBy: req.user._id }];
    } else if (req.user.role === 'student') {
      // Show ALL active courses so students can browse and request enrollment
      filter.isActive = true;
    }

    if (difficulty) filter.difficulty = difficulty;
    if (category) filter.category = category;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      const searchCond = [{ title: rx }, { code: rx }, { description: rx }, { category: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const courses = await Course.find(filter)
      .populate('instructor', 'name email department')
      .sort({ createdAt: -1 })
      .lean();

    const courseIds = courses.map((c) => c._id);
    const [enrollCounts, pendingCounts, topicCounts, materialCounts, assessmentCounts, myEnrollments] = await Promise.all([
      Enrollment.aggregate([
        { $match: { course: { $in: courseIds }, ...APPROVED_FILTER } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      req.user.role !== 'student'
        ? Enrollment.aggregate([
            { $match: { course: { $in: courseIds }, status: 'pending' } },
            { $group: { _id: '$course', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      Topic.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      LearningMaterial.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      Assessment.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      req.user.role === 'student'
        ? Enrollment.find({ student: req.user._id, course: { $in: courseIds } }).lean()
        : Promise.resolve([]),
    ]);

    const toMap = (arr) => new Map(arr.map((x) => [String(x._id), x.count]));
    const eMap = toMap(enrollCounts);
    const pMap = toMap(pendingCounts);
    const tMap = toMap(topicCounts);
    const mMap = toMap(materialCounts);
    const aMap = toMap(assessmentCounts);
    const myMap = new Map(myEnrollments.map((e) => [String(e.course), e]));

    const enriched = courses.map((c) => ({
      ...c,
      studentCount: eMap.get(String(c._id)) || 0,
      pendingCount: pMap.get(String(c._id)) || 0,
      topicCount: tMap.get(String(c._id)) || 0,
      materialCount: mMap.get(String(c._id)) || 0,
      assessmentCount: aMap.get(String(c._id)) || 0,
      enrollment: myMap.get(String(c._id)) || null,
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
};

exports.getCourse = async (req, res, next) => {
  try {
    await ensureCourseAccess(req.params.id, req.user);
    const course = await Course.findById(req.params.id)
      .populate('instructor', 'name email department bio')
      .lean();

    const [topics, materials, assessments, enrollments, pendingEnrollments] = await Promise.all([
      Topic.find({ course: course._id }).sort({ order: 1, createdAt: 1 }).lean(),
      LearningMaterial.find({ course: course._id })
        .populate('topic', 'title')
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      Assessment.find({
        course: course._id,
        ...(req.user.role === 'student' ? { status: 'published' } : {}),
      })
        .select('-questions')
        .populate('topic', 'title')
        .sort({ createdAt: -1 })
        .lean(),
      req.user.role === 'student'
        ? Enrollment.find({ student: req.user._id, course: course._id, ...APPROVED_FILTER }).lean()
        : Enrollment.find({ course: course._id, ...APPROVED_FILTER })
            .populate('student', 'name email department studentId')
            .lean(),
      req.user.role === 'student'
        ? Promise.resolve([])
        : Enrollment.find({ course: course._id, status: 'pending' })
            .populate('student', 'name email department studentId')
            .sort({ requestedAt: -1, createdAt: -1 })
            .lean(),
    ]);

    res.json({
      success: true,
      data: {
        ...course,
        topics,
        materials,
        assessments,
        enrollments: req.user.role === 'student' ? undefined : enrollments,
        pendingEnrollments: req.user.role === 'student' ? undefined : pendingEnrollments,
        myEnrollment: req.user.role === 'student' ? enrollments[0] || null : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.createCourse = async (req, res, next) => {
  try {
    const { title, code, description, category, difficulty, instructor, thumbnailColor } = req.body;
    const assignedInstructor =
      req.user.role === 'instructor' ? req.user._id : instructor || null;

    const course = await Course.create({
      title,
      code: code.toUpperCase(),
      description,
      category: category || 'Computer Science',
      difficulty: difficulty || 'Beginner',
      instructor: assignedInstructor,
      thumbnailColor: thumbnailColor || '#3730a3',
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'course_created',
      entityType: 'Course',
      entityId: course._id,
      description: `Created course "${course.title}" (${course.code})`,
    });

    res.status(201).json({ success: true, message: 'Course created successfully.', data: course });
  } catch (err) {
    next(err);
  }
};

exports.updateCourse = async (req, res, next) => {
  try {
    await ensureCourseAccess(req.params.id, req.user);
    const allowed = ['title', 'code', 'description', 'category', 'difficulty', 'isActive', 'thumbnailColor'];
    if (req.user.role === 'admin') allowed.push('instructor');

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const course = await Course.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('instructor', 'name email');

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'course_updated',
      entityType: 'Course',
      entityId: course._id,
      description: `Updated course "${course.title}"`,
    });

    res.json({ success: true, message: 'Course updated successfully.', data: course });
  } catch (err) {
    next(err);
  }
};

exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }
    await Promise.all([
      Enrollment.deleteMany({ course: course._id }),
      Topic.deleteMany({ course: course._id }),
      LearningMaterial.deleteMany({ course: course._id }),
      Assessment.deleteMany({ course: course._id }),
    ]);

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'course_deleted',
      entityType: 'Course',
      entityId: course._id,
      description: `Deleted course "${course.title}"`,
    });

    res.json({ success: true, message: 'Course deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.enrollStudent = async (req, res, next) => {
  try {
    const course = await ensureCourseAccess(req.params.id, req.user);
    const { studentId } = req.body;
    const student = await User.findOne({ _id: studentId, role: 'student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const enrollment = await Enrollment.findOneAndUpdate(
      { student: student._id, course: course._id },
      {
        $set: {
          status: 'approved',
          reviewedAt: new Date(),
          reviewedBy: req.user._id,
        },
        $setOnInsert: { student: student._id, course: course._id, enrolledAt: new Date() },
      },
      { upsert: true, new: true }
    ).populate('student', 'name email studentId');

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'student_enrolled',
      entityType: 'Enrollment',
      entityId: enrollment._id,
      description: `Enrolled ${student.name} in "${course.title}"`,
    });

    res.status(201).json({ success: true, message: `${student.name} enrolled in course.`, data: enrollment });
  } catch (err) {
    next(err);
  }
};

exports.requestEnrollment = async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, isActive: true }).populate('instructor', 'name email');
    if (!course) {
      return res.status(404).json({ success: false, message: 'Active course not found.' });
    }

    let enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (enrollment) {
      const currentStatus = enrollment.status || 'approved';
      if (currentStatus === 'approved') {
        return res.status(409).json({ success: false, message: 'You are already enrolled in this course.' });
      }
      if (currentStatus === 'pending') {
        return res.status(409).json({ success: false, message: 'Your enrollment request is already pending approval.' });
      }
      // Allow re-request if previously rejected
      enrollment.status = 'pending';
      enrollment.requestedAt = new Date();
      enrollment.reviewedAt = null;
      enrollment.reviewedBy = null;
      await enrollment.save();
    } else {
      enrollment = await Enrollment.create({
        student: req.user._id,
        course: course._id,
        status: 'pending',
        requestedAt: new Date(),
      });
    }

    const instructorName = course.instructor?.name || 'the assigned instructor';
    await logActivity({
      user: req.user._id,
      role: 'student',
      action: 'enrollment_requested',
      entityType: 'Enrollment',
      entityId: enrollment._id,
      description: `${req.user.name} requested enrollment in "${course.title}" (${course.code}) — sent to ${instructorName}`,
      metadata: {
        courseId: course._id,
        studentId: req.user._id,
        instructorId: course.instructor?._id || null,
      },
    });

    res.status(201).json({
      success: true,
      message: `Enrollment request sent to ${instructorName}! You can open the course once approved.`,
      data: enrollment,
    });
  } catch (err) {
    next(err);
  }
};

exports.listPendingRequests = async (req, res, next) => {
  try {
    const courseFilter =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ instructor: req.user._id }, { createdBy: req.user._id }] };

    const assignedCourseIds = await Course.distinct('_id', courseFilter);
    const pending = await Enrollment.find({
      course: { $in: assignedCourseIds },
      status: 'pending',
    })
      .populate('student', 'name email studentId department')
      .populate('course', 'title code instructor')
      .sort({ requestedAt: -1, createdAt: -1 })
      .lean();

    res.json({ success: true, data: pending });
  } catch (err) {
    next(err);
  }
};

exports.reviewEnrollment = async (req, res, next) => {
  try {
    const course = await ensureCourseAccess(req.params.id, req.user);
    const { decision } = req.body;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be "approved" or "rejected".' });
    }

    const enrollment = await Enrollment.findOne({
      course: course._id,
      student: req.params.studentId,
    }).populate('student', 'name email studentId');

    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment request not found.' });
    }

    enrollment.status = decision;
    enrollment.reviewedAt = new Date();
    enrollment.reviewedBy = req.user._id;
    if (decision === 'approved') enrollment.enrolledAt = new Date();
    await enrollment.save();

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: `enrollment_${decision}`,
      entityType: 'Enrollment',
      entityId: enrollment._id,
      description: `${req.user.name} ${decision} ${enrollment.student?.name}'s enrollment in "${course.title}"`,
      metadata: {
        courseId: course._id,
        studentId: enrollment.student?._id,
        decision,
      },
    });

    res.json({
      success: true,
      message:
        decision === 'approved'
          ? `Approved! ${enrollment.student?.name} can now access "${course.title}".`
          : `Rejected ${enrollment.student?.name}'s enrollment request for "${course.title}".`,
      data: enrollment,
    });
  } catch (err) {
    next(err);
  }
};

exports.unenrollStudent = async (req, res, next) => {
  try {
    await ensureCourseAccess(req.params.id, req.user);
    await Enrollment.findOneAndDelete({ course: req.params.id, student: req.params.studentId });
    res.json({ success: true, message: 'Student removed from course.' });
  } catch (err) {
    next(err);
  }
};

exports.toggleMaterialProgress = async (req, res, next) => {
  try {
    const { id: courseId, materialId } = req.params;
    const enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: courseId,
      ...APPROVED_FILTER,
    });
    if (!enrollment) {
      return res.status(403).json({ success: false, message: 'You are not enrolled in this course.' });
    }

    const exists = enrollment.completedMaterials.some((m) => String(m) === String(materialId));
    if (exists) {
      enrollment.completedMaterials = enrollment.completedMaterials.filter((m) => String(m) !== String(materialId));
    } else {
      enrollment.completedMaterials.push(materialId);
    }

    const totalMaterials = await LearningMaterial.countDocuments({ course: courseId });
    enrollment.progressPercent =
      totalMaterials > 0 ? Math.round((enrollment.completedMaterials.length / totalMaterials) * 100) : 0;
    await enrollment.save();

    res.json({
      success: true,
      message: exists ? 'Marked as incomplete.' : 'Marked as completed!',
      data: enrollment,
    });
  } catch (err) {
    next(err);
  }
};
