const mongoose = require('mongoose');

const learningMaterialSchema = new mongoose.Schema(
  {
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
    subtopic: {
      type: String,
      trim: true,
      default: '',
    },
    title: {
      type: String,
      required: [true, 'Material title is required'],
      trim: true,
      maxlength: 180,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1200,
    },
    type: {
      type: String,
      enum: ['pdf', 'video', 'link'],
      required: true,
      index: true,
    },
    fileUrl: {
      type: String,
      default: '',
    },
    fileName: {
      type: String,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    externalUrl: {
      type: String,
      default: '',
    },
    extractedText: {
      type: String,
      default: '',
      select: false,
    },
    views: {
      type: Number,
      default: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

learningMaterialSchema.index({ title: 'text', description: 'text', subtopic: 'text' });

module.exports = mongoose.model('LearningMaterial', learningMaterialSchema);
