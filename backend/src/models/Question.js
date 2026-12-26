const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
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
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      maxlength: 2000,
    },
    options: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => String(o).trim().length > 0),
        message: 'Exactly 4 non-empty options are required',
      },
      required: true,
    },
    correctAnswerIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    explanation: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium',
      index: true,
    },
    marks: {
      type: Number,
      default: 1,
      min: 1,
    },
    source: {
      type: String,
      enum: ['manual', 'ai'],
      default: 'manual',
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'approved', 'rejected'],
      default: 'draft',
      index: true,
    },
    aiProvider: {
      type: String,
      default: '',
    },
    sourceMaterial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LearningMaterial',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

questionSchema.index({ course: 1, topic: 1, status: 1, difficulty: 1 });

module.exports = mongoose.model('Question', questionSchema);
