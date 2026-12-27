const Recommendation = require('../models/Recommendation');
const LearningMaterial = require('../models/LearningMaterial');

exports.listMyRecommendations = async (req, res, next) => {
  try {
    const { includeResolved = 'false', courseId = '', topicId = '' } = req.query;
    const filter = { student: req.user._id };
    if (includeResolved !== 'true') {
      filter.status = { $in: ['active', 'viewed'] };
    }
    if (courseId) filter.course = courseId;
    if (topicId) filter.topic = topicId;

    const recs = await Recommendation.find(filter)
      .populate('course', 'title code')
      .populate('topic', 'title')
      .populate('material', 'title description type subtopic externalUrl fileUrl fileName')
      .sort({ scorePercent: 1, updatedAt: -1 })
      .lean();

    res.json({ success: true, data: recs });
  } catch (err) {
    next(err);
  }
};

exports.markViewed = async (req, res, next) => {
  try {
    const rec = await Recommendation.findOne({ _id: req.params.id, student: req.user._id });
    if (!rec) {
      return res.status(404).json({ success: false, message: 'Recommendation not found.' });
    }
    if (rec.status === 'active') {
      rec.status = 'viewed';
      rec.viewedAt = new Date();
      await rec.save();
    }
    await LearningMaterial.findByIdAndUpdate(rec.material, { $inc: { views: 1 } });

    res.json({ success: true, message: 'Marked as viewed.', data: rec });
  } catch (err) {
    next(err);
  }
};
