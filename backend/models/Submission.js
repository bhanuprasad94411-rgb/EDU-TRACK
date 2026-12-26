
const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
    {
        assessment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Assessment",
            required: true
        },

        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        answers: [
            {
                question: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Question",
                    required: true
                },

                selectedOption: {
                    type: Number,
                    min: 0,
                    max: 3
                },

                code: {
                    type: String,
                    default: ""
                },

                language: {
                    type: String,
                    default: ""
                },

                passedTests: {
                    type: Number,
                    default: 0
                },

                totalTests: {
                    type: Number,
                    default: 0
                },

                marksAwarded: {
                    type: Number,
                    default: 0
                }
            }
        ],

        violationCount: {
            type: Number,
            default: 0,
            min: 0
        },

        autoSubmittedReason: {
            type: String,
            default: null
        },

        startedAt: {
            type: Date,
            required: true,
            default: Date.now
        },

        expiresAt: {
            type: Date,
            required: true
        },

        submittedAt: {
            type: Date,
            default: null
        },

        score: {
            type: Number,
            default: 0,
            min: 0
        },

        totalMarks: {
            type: Number,
            required: true
        },

        percentage: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },

        resultReleased: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

// Prevent a student from creating duplicate attempts
submissionSchema.index(
    { assessment: 1, student: 1 },
    { unique: true }
);

const Submission = mongoose.model("Submission", submissionSchema);

module.exports = Submission;

