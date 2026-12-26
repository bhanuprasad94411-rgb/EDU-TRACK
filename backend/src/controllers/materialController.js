const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const LearningMaterial = require('../models/LearningMaterial');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { ensureCourseAccess } = require('./courseController');
const { syncMaterialToWeakStudents } = require('../services/recommendationService');
const { logActivity } = require('../utils/activityLogger');

const safeExtractPdfText = async (filePath) => {
  try {
    const buffer = fs.readFileSync(filePath);
    const parsed = await pdfParse(buffer);
    return (parsed.text || '').trim().slice(0, 12000);
  } catch (_err) {
    return '';
  }
};

exports.listMaterials = async (req, res, next) => {
  try {
    const { courseId, topicId, type, search = '' } = req.query;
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
    } else if (courseId) {
      filter.course = courseId;
    }

    if (topicId) filter.topic = topicId;
    if (type && ['pdf', 'video', 'link'].includes(type)) filter.type = type;
    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { subtopic: rx }];
    }

    const materials = await LearningMaterial.find(filter)
      .populate('course', 'title code')
      .populate('topic', 'title order subtopics')
      .populate('uploadedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    materials.sort((a, b) => {
      const courseCmp = String(a.course?.code || '').localeCompare(String(b.course?.code || ''));
      if (courseCmp !== 0) return courseCmp;
      const orderDiff = (a.topic?.order ?? 9999) - (b.topic?.order ?? 9999);
      if (orderDiff !== 0) return orderDiff;
      // Within a topic, respect the subtopics array order if present
      const subs = a.topic?.subtopics || [];
      const idxA = subs.findIndex((s) => s.title === a.subtopic || s.title === a.title);
      const idxB = subs.findIndex((s) => s.title === b.subtopic || s.title === b.title);
      if (idxA !== -1 && idxB !== -1 && idxA !== idxB) return idxA - idxB;
      return new Date(a.createdAt) - new Date(b.createdAt);
    });

    res.json({ success: true, data: materials });
  } catch (err) {
    next(err);
  }
};

exports.createMaterial = async (req, res, next) => {
  try {
    const { course, topic, subtopic = '', title, description = '', type, externalUrl = '' } = req.body;
    await ensureCourseAccess(course, req.user);

    let fileUrl = '';
    let fileName = '';
    let fileSize = 0;
    let extractedText = '';

    if (type === 'pdf') {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Please upload a valid PDF file.' });
      }
      fileUrl = `/uploads/${req.file.filename}`;
      fileName = req.file.originalname;
      fileSize = req.file.size;
      extractedText = await safeExtractPdfText(req.file.path);
    } else if (!externalUrl || !/^https?:\/\//i.test(externalUrl.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid URL starting with http:// or https://.',
      });
    }

    const material = await LearningMaterial.create({
      course,
      topic,
      subtopic,
      title,
      description,
      type,
      fileUrl,
      fileName,
      fileSize,
      externalUrl: externalUrl.trim(),
      extractedText,
      uploadedBy: req.user._id,
    });

    await syncMaterialToWeakStudents(material);

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'material_uploaded',
      entityType: 'LearningMaterial',
      entityId: material._id,
      description: `Added ${type.toUpperCase()} material "${material.title}"`,
    });

    const populated = await LearningMaterial.findById(material._id)
      .populate('course', 'title code')
      .populate('topic', 'title');

    res.status(201).json({ success: true, message: 'Learning material added.', data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateMaterial = async (req, res, next) => {
  try {
    const material = await LearningMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ success: false, message: 'Material not found.' });
    await ensureCourseAccess(material.course, req.user);

    const allowed = ['title', 'description', 'topic', 'subtopic', 'externalUrl'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) material[key] = req.body[key];
    }
    await material.save();

    res.json({ success: true, message: 'Material updated.', data: material });
  } catch (err) {
    next(err);
  }
};

exports.deleteMaterial = async (req, res, next) => {
  try {
    const material = await LearningMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ success: false, message: 'Material not found.' });
    await ensureCourseAccess(material.course, req.user);

    if (material.fileUrl) {
      const fullPath = path.join(__dirname, '..', '..', material.fileUrl.replace(/^\//, ''));
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
        } catch (_e) {
          // ignore unlink error
        }
      }
    }

    await material.deleteOne();
    res.json({ success: true, message: 'Material deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.recordView = async (req, res, next) => {
  try {
    const material = await LearningMaterial.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    );
    if (!material) return res.status(404).json({ success: false, message: 'Material not found.' });
    res.json({ success: true, data: material });
  } catch (err) {
    next(err);
  }
};
