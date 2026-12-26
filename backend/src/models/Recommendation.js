const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      required: true,
      index: true,
    },
    topicTitle: {
      type: String,
      required: true,
    },
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LearningMaterial',
      required: true,
    },
    scorePercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    message: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'viewed', 'resolved'],
      default: 'active',
      index: true,
    },
    viewedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

recommendationSchema.index({ student: 1, topic: 1, material: 1 }, { unique: true });

module.exports = mongoose.model('Recommendation', recommendationSchema);
