
const Question = require("../models/Question");
const Course = require("../models/Course");
const Assessment = require("../models/Assessment");
const Material = require("../models/Material");
const { generateAIQuestions, generateAICodingQuestion } = require("../services/geminiService");
// 1. CREATE QUESTION (Instructor only — supports MCQ and Coding)
const createQuestion = async (req, res) => {
    try {
        const {
            courseId,
            topic,
            difficulty,
            type,
            questionText,
            options,
            correctAnswer,
            explanation,
            language,
            constraints,
            starterCode,
            solutionCode,
            defaultMarks,
            testCases
        } = req.body;

        const safeType = type === "coding" ? "coding" : "mcq";

        if (!courseId || !topic || !questionText) {
            return res.status(400).json({
                success: false,
                message: "Please provide courseId, topic, and questionText"
            });
        }

        if (safeType === "mcq") {
            if (
                !Array.isArray(options) ||
                options.length !== 4 ||
                options.some(option => typeof option !== "string" || !option.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide exactly four valid options"
                });
            }

            if (
                !Number.isInteger(correctAnswer) ||
                correctAnswer < 0 ||
                correctAnswer > 3
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Correct answer must be between 0 and 3"
                });
            }
        } else {
            if (!Array.isArray(testCases) || testCases.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Coding questions must include at least one test case"
                });
            }
        }

        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You can only add questions to your own courses"
            });
        }

        const validDifficulties = ["Easy", "Medium", "Hard"];
        const safeDifficulty = validDifficulties.includes(difficulty) ? difficulty : "Medium";

        const questionPayload = {
            course: courseId,
            topic,
            difficulty: safeDifficulty,
            type: safeType,
            questionText,
            explanation: explanation || "",
            defaultMarks: Number(defaultMarks) > 0 ? Number(defaultMarks) : (safeType === "coding" ? 10 : 1),
            source: "manual",
            status: "pending",
            createdBy: req.user.id
        };

        if (safeType === "mcq") {
            questionPayload.options = options;
            questionPayload.correctAnswer = correctAnswer;
        } else {
            questionPayload.language = ["python", "javascript", "java"].includes(language) ? language : "python";
            questionPayload.constraints = constraints || "";
            questionPayload.starterCode = starterCode || "";
            questionPayload.solutionCode = solutionCode || "";
            questionPayload.testCases = testCases.map((tc) => ({
                input: String(tc.input ?? ""),
                expectedOutput: String(tc.expectedOutput ?? ""),
                isHidden: Boolean(tc.isHidden),
                explanation: String(tc.explanation ?? "")
            }));
        }

        const question = await Question.create(questionPayload);

        res.status(201).json({
            success: true,
            message: "Question created and sent for approval",
            question
        });

    } catch (error) {
        console.error("Create question error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to create question"
        });
    }
};

// 2. VIEW QUESTIONS FOR OWN COURSE
const getCourseQuestions = async (req, res) => {
    try {
        const course = await Course.findById(req.params.courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot access these questions"
            });
        }

        const questions = await Question.find({
            course: course._id
        });

        res.status(200).json({
            success: true,
            count: questions.length,
            questions
        });

    } catch (error) {
        console.error("Get questions error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch questions"
        });
    }
};

// 3. APPROVE OR REJECT QUESTION
const updateQuestionStatus = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["approved", "rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be approved or rejected"
            });
        }

        const question = await Question.findById(req.params.questionId);

        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found"
            });
        }

        const course = await Course.findById(question.course);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can review this question"
            });
        }

        question.status = status;
        await question.save();

        res.status(200).json({
            success: true,
            message: `Question ${status} successfully`,
            question
        });

    } catch (error) {
        console.error("Question review error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update question status"
        });
    }
};
const generateQuestionsWithAI = async (req, res) => {
    try {
        const { courseId, topic, count, difficulty, materialId } = req.body;

        // Validate input
        if (!courseId || (!topic && !materialId)) {
            return res.status(400).json({
                success: false,
                message: "Please provide courseId and either a topic or a learning material"
            });
        }

        const validDifficulties = ["Easy", "Medium", "Hard"];
        const safeDifficulty = validDifficulties.includes(difficulty) ? difficulty : "Medium";

        const questionCount = Number(count || 5);

        if (!Number.isInteger(questionCount) ||
            questionCount < 1 ||
            questionCount > 20) {
            return res.status(400).json({
                success: false,
                message: "Question count must be between 1 and 20"
            });
        }

        // Check whether course exists
        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        // Only the course instructor can generate questions
        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized for this course"
            });
        }

        let materialContext = null;
        if (materialId) {
            const material = await Material.findOne({
                _id: materialId,
                course: courseId
            }).select("title description type resourceUrl");

            if (!material) {
                return res.status(404).json({
                    success: false,
                    message: "Selected learning material not found for this course"
                });
            }

            materialContext = {
                title: material.title,
                description: material.description,
                type: material.type,
                resourceUrl: material.resourceUrl
            };
        }

        const effectiveTopic = (topic && topic.trim())
            ? topic.trim()
            : materialContext.title;

        // Generate questions using Gemini
        const generatedQuestions = await generateAIQuestions(
            effectiveTopic,
            questionCount,
            safeDifficulty,
            materialContext
        );

        // Validate AI response
        if (!Array.isArray(generatedQuestions) ||
            generatedQuestions.length !== questionCount) {
            throw new Error("Invalid AI question response");
        }

        const questionsToSave = generatedQuestions.map((q) => {
            if (
                !q.questionText ||
                !Array.isArray(q.options) ||
                q.options.length !== 4 ||
                q.options.some(option =>
                    typeof option !== "string" || !option.trim()
                ) ||
                !Number.isInteger(q.correctAnswer) ||
                q.correctAnswer < 0 ||
                q.correctAnswer > 3
            ) {
                throw new Error("AI generated an invalid question");
            }

            return {
                course: courseId,
                topic: effectiveTopic,
                difficulty: safeDifficulty,
                questionText: q.questionText,
                options: q.options,
                correctAnswer: q.correctAnswer,
                explanation: q.explanation || "",
                source: "AI",
                status: "pending",
                createdBy: req.user.id
            };
        });

        // Save questions in MongoDB
        const savedQuestions = await Question.insertMany(
            questionsToSave
        );

        res.status(201).json({
            success: true,
            message: "AI questions generated successfully. Instructor approval required.",
            count: savedQuestions.length,
            questions: savedQuestions
        });

    } catch (error) {
        console.error("AI question generation error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to generate AI questions",
            error: error.message
        });
    }
};
const updateQuestion = async (req, res) => {
    try {
        const { topic, difficulty, questionText, options, correctAnswer, explanation } = req.body;

        const question = await Question.findById(req.params.questionId);
        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found"
            });
        }

        const course = await Course.findById(question.course);
        if (!course || course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can edit this question"
            });
        }

        if (options !== undefined) {
            if (
                !Array.isArray(options) ||
                options.length !== 4 ||
                options.some(option => typeof option !== "string" || !option.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide exactly four valid options"
                });
            }
            question.options = options;
        }

        if (correctAnswer !== undefined) {
            if (
                !Number.isInteger(correctAnswer) ||
                correctAnswer < 0 ||
                correctAnswer > 3
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Correct answer must be between 0 and 3"
                });
            }
            question.correctAnswer = correctAnswer;
        }

        if (topic !== undefined) {
            if (!String(topic).trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Topic cannot be empty"
                });
            }
            question.topic = String(topic).trim();
        }
        if (questionText !== undefined) {
            if (!String(questionText).trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Question text cannot be empty"
                });
            }
            question.questionText = String(questionText).trim();
        }
        if (difficulty !== undefined) {
            if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
                return res.status(400).json({
                    success: false,
                    message: "Difficulty must be Easy, Medium, or Hard"
                });
            }
            question.difficulty = difficulty;
        }
        if (explanation !== undefined) question.explanation = explanation;

        await question.save();

        res.status(200).json({
            success: true,
            message: "Question updated successfully",
            question
        });
    } catch (error) {
        console.error("Update question error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update question"
        });
    }
};

const deleteQuestion = async (req, res) => {
    try {
        const question = await Question.findById(req.params.questionId);
        if (!question) {
            return res.status(404).json({
                success: false,
                message: "Question not found"
            });
        }

        const course = await Course.findById(question.course);
        if (!course || course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can delete this question"
            });
        }

        const usedInAssessment = await Assessment.exists({
            questions: question._id
        });
        if (usedInAssessment) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete a question that is already used in an assessment"
            });
        }

        await question.deleteOne();

        res.status(200).json({
            success: true,
            message: "Question deleted successfully"
        });
    } catch (error) {
        console.error("Delete question error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to delete question"
        });
    }
};

const generateCodingQuestionWithAI = async (req, res) => {
    try {
        const { courseId, topic, difficulty, language, materialId } = req.body;

        if (!courseId || (!topic && !materialId)) {
            return res.status(400).json({
                success: false,
                message: "Please provide courseId and either a topic or a learning material"
            });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized for this course"
            });
        }

        let materialContext = null;
        if (materialId) {
            const material = await Material.findOne({
                _id: materialId,
                course: courseId
            }).select("title description type resourceUrl");

            if (!material) {
                return res.status(404).json({
                    success: false,
                    message: "Selected learning material not found for this course"
                });
            }

            materialContext = {
                title: material.title,
                description: material.description,
                type: material.type,
                resourceUrl: material.resourceUrl
            };
        }

        const validDifficulties = ["Easy", "Medium", "Hard"];
        const safeDifficulty = validDifficulties.includes(difficulty) ? difficulty : "Medium";
        const safeLanguage = ["python", "javascript", "java"].includes((language || "").toLowerCase())
            ? language.toLowerCase()
            : "python";
        const effectiveTopic = (topic && topic.trim()) ? topic.trim() : materialContext.title;

        const generated = await generateAICodingQuestion(
            effectiveTopic,
            safeDifficulty,
            safeLanguage,
            materialContext
        );

        const question = await Question.create({
            course: courseId,
            topic: generated.title || effectiveTopic,
            difficulty: safeDifficulty,
            type: "coding",
            questionText: generated.questionText,
            language: safeLanguage,
            constraints: generated.constraints || "",
            starterCode: generated.starterCode || "",
            solutionCode: generated.solutionCode || "",
            defaultMarks: Number(generated.suggestedMarks) > 0 ? Number(generated.suggestedMarks) : 10,
            testCases: (generated.testCases || []).map((tc) => ({
                input: String(tc.input ?? ""),
                expectedOutput: String(tc.expectedOutput ?? ""),
                isHidden: Boolean(tc.isHidden),
                explanation: String(tc.explanation ?? "")
            })),
            explanation: generated.explanation || "",
            source: "AI",
            status: "pending",
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            message: "AI coding question generated successfully! Instructor approval required.",
            question
        });
    } catch (error) {
        console.error("AI coding question generation error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to generate AI coding question",
            error: error.message
        });
    }
};

module.exports = {
    createQuestion,
    getCourseQuestions,
    updateQuestionStatus,
    updateQuestion,
    deleteQuestion,
    generateQuestionsWithAI,
    generateCodingQuestionWithAI
};