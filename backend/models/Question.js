
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
    {
        course: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true
        },

        topic: {
            type: String,
            required: true,
            trim: true
        },

        difficulty: {
            type: String,
            enum: ["Easy", "Medium", "Hard"],
            default: "Medium"
        },

        type: {
            type: String,
            enum: ["mcq", "coding"],
            default: "mcq"
        },

        questionText: {
            type: String,
            required: true
        },

        options: {
            type: [String],
            default: [],
            validate: {
                validator: function (options) {
                    if (this.type === "coding") return true;
                    return Array.isArray(options) && options.length === 4;
                },
                message: "An MCQ question must have exactly 4 options"
            }
        },

        correctAnswer: {
            type: Number,
            min: 0,
            max: 3,
            required: function () {
                return this.type !== "coding";
            }
        },

        // Coding question fields
        language: {
            type: String,
            enum: ["python", "javascript", "java"],
            default: "python"
        },

        constraints: {
            type: String,
            default: ""
        },

        starterCode: {
            type: String,
            default: ""
        },

        solutionCode: {
            type: String,
            default: ""
        },

        defaultMarks: {
            type: Number,
            default: 1,
            min: 1
        },

        testCases: [
            {
                input: { type: String, default: "" },
                expectedOutput: { type: String, required: true },
                isHidden: { type: Boolean, default: false },
                explanation: { type: String, default: "" }
            }
        ],

        explanation: {
            type: String,
            default: ""
        },

        source: {
            type: String,
            enum: ["manual", "AI"],
            default: "manual"
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Question = mongoose.model("Question", questionSchema);

module.exports = Question;
