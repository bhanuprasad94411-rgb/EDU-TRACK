const Topic = require('../models/Topic');
const { ensureCourseAccess } = require('./courseController');

exports.listTopics = async (req, res, next) => {
  try {
    const { courseId } = req.query;
    const filter = {};
    if (courseId) {
      await ensureCourseAccess(courseId, req.user);
      filter.course = courseId;
    }
    const topics = await Topic.find(filter)
      .populate('course', 'title code')
      .sort({ order: 1, createdAt: 1 })
      .lean();
    res.json({ success: true, data: topics });
  } catch (err) {
    next(err);
  }
};

exports.createTopic = async (req, res, next) => {
  try {
    const { course, title, description = '', order = 1, subtopics = [] } = req.body;
    await ensureCourseAccess(course, req.user);

    const topic = await Topic.create({
      course,
      title,
      description,
      order: Number(order) || 1,
      subtopics: Array.isArray(subtopics) ? subtopics.filter((s) => s && s.title) : [],
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, message: 'Topic created successfully.', data: topic });
  } catch (err) {
    next(err);
  }
};

exports.updateTopic = async (req, res, next) => {
  try {
    const topic = await Topic.findById(req.params.id);
    if (!topic) return res.status(404).json({ success: false, message: 'Topic not found.' });
    await ensureCourseAccess(topic.course, req.user);

    const { title, description, order, subtopics } = req.body;
    if (title !== undefined) topic.title = title;
    if (description !== undefined) topic.description = description;
    if (order !== undefined) topic.order = Number(order) || 1;
    if (Array.isArray(subtopics)) topic.subtopics = subtopics.filter((s) => s && s.title);
    await topic.save();

    res.json({ success: true, message: 'Topic updated successfully.', data: topic });
  } catch (err) {
    next(err);
  }
};

exports.deleteTopic = async (req, res, next) => {
  try {
    const topic = await Topic.findById(req.params.id);
    if (!topic) return res.status(404).json({ success: false, message: 'Topic not found.' });
    await ensureCourseAccess(topic.course, req.user);
    await topic.deleteOne();
    res.json({ success: true, message: 'Topic deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
