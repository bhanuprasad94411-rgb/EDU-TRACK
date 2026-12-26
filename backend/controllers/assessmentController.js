
const Assessment = require("../models/Assessment");
const Course = require("../models/Course");
const Question = require("../models/Question");
const Submission = require("../models/Submission");
const Material = require("../models/Material");
const { evaluateCodeAgainstTests } = require("../services/codeRunnerService");
const { generateSolutionForCodingQuestion } = require("../services/geminiService");
// Create an assessment
const createAssessment = async (req, res) => {
    try {
        const {
            title,
            description,
            courseId,
            questionIds,
            questionMarks,
            duration,
            passingMarks,
            shuffleQuestions
        } = req.body;

        // Validate required fields
        if (
            !title ||
            !description ||
            !courseId ||
            !questionIds ||
            !Array.isArray(questionIds) ||
            questionIds.length === 0 ||
            !duration
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required assessment details"
            });
        }

        if (!Number.isInteger(duration) || duration < 1) {
            return res.status(400).json({
                success: false,
                message: "Duration must be a positive number of minutes"
            });
        }

        // Check course
        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        // Only the course instructor can create assessments
        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot create an assessment for this course"
            });
        }

        // Check approved questions
        const questions = await Question.find({
            _id: { $in: questionIds },
            course: courseId,
            status: "approved"
        });

        if (questions.length !== questionIds.length) {
            return res.status(400).json({
                success: false,
                message: "Some questions are invalid or not approved"
            });
        }

        // Build custom marks per question (falls back to question.defaultMarks or 1 for MCQ / 10 for Coding)
        const marksInputMap = new Map();
        if (Array.isArray(questionMarks)) {
            questionMarks.forEach((entry) => {
                if (entry && entry.question) {
                    marksInputMap.set(String(entry.question), Number(entry.marks));
                }
            });
        } else if (questionMarks && typeof questionMarks === "object") {
            Object.entries(questionMarks).forEach(([qId, m]) => {
                marksInputMap.set(String(qId), Number(m));
            });
        }

        const resolvedQuestionMarks = questions.map((q) => {
            const rawMark = marksInputMap.get(q._id.toString());
            const fallback = q.defaultMarks || (q.type === "coding" ? 10 : 1);
            const marks =
                Number.isFinite(rawMark) && rawMark >= 1
                    ? Math.round(rawMark)
                    : fallback;
            return {
                question: q._id,
                marks
            };
        });

        const totalMarks = resolvedQuestionMarks.reduce((sum, item) => sum + item.marks, 0);
        const safePassingMarks =
            passingMarks !== undefined && passingMarks !== "" && passingMarks !== null
                ? Number(passingMarks)
                : Math.ceil(totalMarks * 0.5);

        if (
            !Number.isFinite(safePassingMarks) ||
            safePassingMarks < 0 ||
            safePassingMarks > totalMarks
        ) {
            return res.status(400).json({
                success: false,
                message: `Passing marks must be between 0 and ${totalMarks}`
            });
        }

        const assessment = await Assessment.create({
            title,
            description,
            course: courseId,
            questions: questionIds,
            questionMarks: resolvedQuestionMarks,
            duration,
            totalMarks,
            passingMarks: safePassingMarks,
            shuffleQuestions: Boolean(shuffleQuestions),
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            message: "Assessment created successfully",
            assessment
        });

    } catch (error) {
        console.error("Assessment creation error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to create assessment"
        });
    }
};

const publishAssessment = async (req, res) => {
    try {
        const assessment = await Assessment.findById(
            req.params.assessmentId
        );

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found"
            });
        }

        const course = await Course.findById(assessment.course);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You cannot publish this assessment"
            });
        }

        assessment.isPublished = true;
        await assessment.save();

        res.status(200).json({
            success: true,
            message: "Assessment published successfully",
            assessment
        });

    } catch (error) {
        console.error("Publish assessment error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to publish assessment"
        });
    }
};

const getStudentAssessments = async (req, res) => {
    try {
        // Find courses in which the student is enrolled
        const courses = await Course.find({
            enrolledStudents: req.user.id,
            isActive: true
        }).select("_id");

        const courseIds = courses.map(course => course._id);

        // Find published assessments for those courses
        const assessments = await Assessment.find({
            course: { $in: courseIds },
            isPublished: true
        })
            .select("-questions")
            .populate("course", "title category")
            .sort({ createdAt: -1 });

        const assessmentIds = assessments.map(a => a._id);
        const submissions = await Submission.find({
            student: req.user.id,
            assessment: { $in: assessmentIds }
        }).select("assessment startedAt expiresAt submittedAt resultReleased score totalMarks percentage");

        const submissionMap = new Map(
            submissions.map(sub => [sub.assessment.toString(), sub])
        );

        const now = new Date();
        const enrichedAssessments = assessments.map(assessment => {
            const sub = submissionMap.get(assessment._id.toString());
            let attemptStatus = "not_started";

            if (sub) {
                if (sub.submittedAt) {
                    attemptStatus = "submitted";
                } else if (now > sub.expiresAt) {
                    attemptStatus = "expired";
                } else {
                    attemptStatus = "in_progress";
                }
            }

            return {
                ...assessment.toObject(),
                attemptStatus,
                resultReleased: sub ? Boolean(sub.resultReleased) : false,
                submittedAt: sub ? sub.submittedAt : null,
                expiresAt: sub ? sub.expiresAt : null,
                ...(sub && sub.resultReleased && {
                    score: sub.score,
                    percentage: Number((sub.percentage ?? 0).toFixed(2))
                })
            };
        });

        res.status(200).json({
            success: true,
            count: enrichedAssessments.length,
            assessments: enrichedAssessments
        });

    } catch (error) {
        console.error("Student assessments error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch assessments"
        });
    }
};

const getInstructorAssessments = async (req, res) => {
    try {
        // Find courses created by this instructor
        const courses = await Course.find({
            instructor: req.user.id
        }).select("_id");

        const courseIds = courses.map(course => course._id);

        // Find assessments belonging to those courses
        const assessments = await Assessment.find({
            course: { $in: courseIds }
        })
            .populate("course", "title")
            .sort({ createdAt: -1 });

        const assessmentIds = assessments.map(a => a._id);
        const submissions = await Submission.find({
            assessment: { $in: assessmentIds }
        }).select("assessment submittedAt resultReleased");

        const statsMap = new Map();
        submissions.forEach(sub => {
            const key = sub.assessment.toString();
            if (!statsMap.has(key)) {
                statsMap.set(key, {
                    totalAttempts: 0,
                    submittedCount: 0,
                    releasedCount: 0
                });
            }
            const stat = statsMap.get(key);
            stat.totalAttempts++;
            if (sub.submittedAt) {
                stat.submittedCount++;
                if (sub.resultReleased) {
                    stat.releasedCount++;
                }
            }
        });

        const enrichedAssessments = assessments.map(assessment => {
            const stat = statsMap.get(assessment._id.toString()) || {
                totalAttempts: 0,
                submittedCount: 0,
                releasedCount: 0
            };

            return {
                ...assessment.toObject(),
                questionCount: assessment.questions?.length || 0,
                totalAttempts: stat.totalAttempts,
                submittedCount: stat.submittedCount,
                releasedCount: stat.releasedCount,
                allResultsReleased:
                    stat.submittedCount > 0 &&
                    stat.releasedCount === stat.submittedCount
            };
        });

        res.status(200).json({
            success: true,
            count: enrichedAssessments.length,
            assessments: enrichedAssessments
        });

    } catch (error) {
        console.error("Instructor assessments error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch instructor assessments"
        });
    }
};

const submitAssessment = async (req, res) => {
    try {
        const { assessmentId } = req.params;
        const { answers, violationCount, autoSubmittedReason } = req.body;
        const studentId = req.user.id;

        // Check whether answers were provided
        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: "Please provide answers as an array"
            });
        }

        // Find the student's submission
        const submission = await Submission.findOne({
            assessment: assessmentId,
            student: studentId
        });

        if (!submission) {
            return res.status(404).json({
                success: false,
                message: "Assessment attempt not found"
            });
        }

        if (submission.submittedAt) {
            return res.status(409).json({
                success: false,
                message: "Assessment already submitted"
            });
        }

        // Allow a short grace period for automatic timer / proctoring submissions
        const GRACE_PERIOD_MS = 20 * 1000;
        if (
            !autoSubmittedReason &&
            new Date().getTime() > submission.expiresAt.getTime() + GRACE_PERIOD_MS
        ) {
            return res.status(400).json({
                success: false,
                message: "Assessment time has expired"
            });
        }

        // Find the assessment
        const assessment = await Assessment.findById(assessmentId);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found"
            });
        }

        // Get approved questions
        const questions = await Question.find({
            _id: { $in: assessment.questions },
            status: "approved"
        });

        const questionMap = new Map(
            questions.map(q => [q._id.toString(), q])
        );

        const marksMap = new Map(
            (assessment.questionMarks || []).map(entry => [
                entry.question.toString(),
                entry.marks
            ])
        );

        const answerMap = new Map();

        // Validate student answers (supports MCQ and Coding)
        for (const answer of answers) {
            const questionId = String(answer.question);
            const q = questionMap.get(questionId);

            if (!q || answerMap.has(questionId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid or duplicate answer"
                });
            }

            if (q.type === "coding") {
                answerMap.set(questionId, {
                    code: String(answer.code || ""),
                    language: String(answer.language || q.language || "python")
                });
            } else {
                if (
                    !Number.isInteger(answer.selectedOption) ||
                    answer.selectedOption < 0 ||
                    answer.selectedOption > 3
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid MCQ option selected"
                    });
                }
                answerMap.set(questionId, {
                    selectedOption: answer.selectedOption
                });
            }
        }

        // Calculate weighted marks
        let score = 0;
        const savedAnswers = [];

        for (const questionId of assessment.questions) {
            const id = questionId.toString();
            const q = questionMap.get(id);
            if (!q) continue;

            const weight = marksMap.get(id) ?? q.defaultMarks ?? (q.type === "coding" ? 10 : 1);
            const studentAns = answerMap.get(id);

            if (q.type === "coding") {
                const code = studentAns?.code || "";
                const language = studentAns?.language || q.language || "python";
                let passedTests = 0;
                const totalTests = (q.testCases || []).length;
                let marksAwarded = 0;

                if (code.trim() && totalTests > 0) {
                    const evaluation = await evaluateCodeAgainstTests(
                        language,
                        code,
                        q.testCases
                    );
                    passedTests = evaluation.passedCount;
                    marksAwarded = Number(((passedTests / totalTests) * weight).toFixed(2));
                }

                score += marksAwarded;
                savedAnswers.push({
                    question: questionId,
                    code,
                    language,
                    passedTests,
                    totalTests,
                    marksAwarded
                });
            } else {
                const selectedOption = studentAns?.selectedOption;
                const isCorrect =
                    selectedOption !== undefined &&
                    q.correctAnswer === selectedOption;
                const marksAwarded = isCorrect ? weight : 0;
                score += marksAwarded;

                savedAnswers.push({
                    question: questionId,
                    ...(selectedOption !== undefined && { selectedOption }),
                    marksAwarded
                });
            }
        }

        score = Number(score.toFixed(2));

        // Save submission and result
        submission.answers = savedAnswers;
        submission.score = score;
        submission.totalMarks = assessment.totalMarks;
        submission.percentage = assessment.totalMarks > 0
            ? Number(((score / assessment.totalMarks) * 100).toFixed(2))
            : 0;
        submission.violationCount = Math.max(0, Number(violationCount) || 0);
        submission.autoSubmittedReason = autoSubmittedReason ? String(autoSubmittedReason) : null;
        submission.submittedAt = new Date();

        await submission.save();

        res.status(200).json({
            success: true,
            message: autoSubmittedReason
                ? "Assessment auto-submitted."
                : "Assessment submitted successfully",
            submittedAt: submission.submittedAt,
            resultReleased: submission.resultReleased
        });

    } catch (error) {
        console.error("Submit assessment error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to submit assessment"
        });
    }
};
const releaseAssessmentResults = async (req, res) => {
    try {
        const { assessmentId } = req.params;

        // Find the assessment
        const assessment = await Assessment.findById(assessmentId);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found"
            });
        }

        // Check whether the instructor owns the course
        const course = await Course.findOne({
            _id: assessment.course,
            instructor: req.user.id
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to release these results"
            });
        }

        // Release results for submitted attempts
        const result = await Submission.updateMany(
            {
                assessment: assessmentId,
                submittedAt: { $ne: null }
            },
            {
                $set: { resultReleased: true }
            }
        );

        res.status(200).json({
            success: true,
            message: "Assessment results released successfully",
            releasedCount: result.modifiedCount
        });

    } catch (error) {
        console.error("Release results error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to release assessment results"
        });
    }
};
const getStudentResult = async (req, res) => {
    try {
        const { assessmentId } = req.params;
        const studentId = req.user.id;

        // Find the student's submission
        const submission = await Submission.findOne({
            assessment: assessmentId,
            student: studentId
        })
            .populate("assessment", "title totalMarks passingMarks questionMarks")
            .populate("answers.question", "type topic difficulty questionText options correctAnswer explanation language constraints starterCode solutionCode testCases defaultMarks");

        if (!submission || !submission.submittedAt) {
            return res.status(404).json({
                success: false,
                message: "Submitted assessment result not found"
            });
        }

        // Check whether instructor released the result
        if (!submission.resultReleased) {
            return res.status(403).json({
                success: false,
                message: "Your result has not been released yet"
            });
        }

        const requiredPassingMarks =
            submission.assessment?.passingMarks !== null &&
            submission.assessment?.passingMarks !== undefined
                ? submission.assessment.passingMarks
                : Math.ceil(submission.totalMarks * 0.5);

        const marksMap = new Map(
            (submission.assessment?.questionMarks || []).map(entry => [
                entry.question.toString(),
                entry.marks
            ])
        );

        const questionReview = [];
        for (let index = 0; index < (submission.answers || []).length; index++) {
            const ans = submission.answers[index];
            if (!ans.question) continue;

            const q = ans.question;
            const qType = q.type || "mcq";
            const maxMarks = marksMap.get(q._id.toString()) ?? q.defaultMarks ?? (qType === "coding" ? 10 : 1);
            const selectedOption =
                ans.selectedOption !== undefined ? ans.selectedOption : null;
            const isCorrect =
                qType === "coding"
                    ? (ans.totalTests > 0 && ans.passedTests === ans.totalTests)
                    : (selectedOption !== null && selectedOption === q.correctAnswer);

            let solutionCode = qType === "coding" ? (q.solutionCode || "") : "";
            if (qType === "coding" && !solutionCode) {
                const generated = await generateSolutionForCodingQuestion(q);
                if (generated) {
                    solutionCode = generated;
                    await Question.findByIdAndUpdate(q._id, { solutionCode: generated });
                }
            }

            questionReview.push({
                number: questionReview.length + 1,
                questionId: q._id,
                type: qType,
                topic: q.topic,
                difficulty: q.difficulty || "Medium",
                questionText: q.questionText,
                options: q.options || [],
                selectedOption,
                correctAnswer: q.correctAnswer,
                code: ans.code || "",
                solutionCode,
                language: ans.language || q.language || "",
                passedTests: ans.passedTests || 0,
                totalTests: ans.totalTests || 0,
                marksAwarded: ans.marksAwarded !== undefined ? ans.marksAwarded : (isCorrect ? maxMarks : 0),
                maxMarks,
                isCorrect,
                explanation: qType === "coding" ? "" : (q.explanation || "")
            });
        }

        // Send result + full question review (only after release)
        res.status(200).json({
            success: true,
            message: "Result fetched successfully",
            result: {
                assessmentTitle: submission.assessment.title,
                score: submission.score,
                totalMarks: submission.totalMarks,
                passingMarks: requiredPassingMarks,
                percentage: Number((submission.percentage ?? 0).toFixed(2)),
                submittedAt: submission.submittedAt,
                violationCount: submission.violationCount || 0,
                autoSubmittedReason: submission.autoSubmittedReason || null,
                status: submission.score >= requiredPassingMarks
                    ? "Passed"
                    : "Needs Improvement",
                questionReview
            }
        });

    } catch (error) {
        console.error("Get student result error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch result"
        });
    }
};
const getStudentAnalytics = async (req, res) => {
    try {
        const studentId = req.user.id;

        // Find all submitted and released assessments
        const submissions = await Submission.find({
            student: studentId,
            submittedAt: { $ne: null },
            resultReleased: true
        }).populate("answers.question");

        if (submissions.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No released assessment results available",
                topicAnalytics: [],
                recommendations: []
            });
        }

        // Store topic-wise performance
        const topicStats = {};

        submissions.forEach(submission => {
            submission.answers.forEach(answer => {
                const question = answer.question;

                if (!question) return;

                const topic = question.topic;

                if (!topicStats[topic]) {
                    topicStats[topic] = {
                        topic,
                        totalQuestions: 0,
                        attempted: 0,
                        correct: 0
                    };
                }

                topicStats[topic].totalQuestions++;

                if (answer.selectedOption !== undefined) {
                    topicStats[topic].attempted++;

                    if (
                        answer.selectedOption === question.correctAnswer
                    ) {
                        topicStats[topic].correct++;
                    }
                }
            });
        });

        // Calculate topic-wise percentages
        const topicAnalytics = Object.values(topicStats).map(item => {
            const percentage = item.attempted > 0
                ? (item.correct / item.attempted) * 100
                : 0;

            return {
                ...item,
                percentage: Number(percentage.toFixed(2))
            };
        });

        // Generate personalized recommendations with matching course materials
        const weakTopics = topicAnalytics.filter(item => item.percentage < 50);

        let enrolledMaterials = [];
        if (weakTopics.length > 0) {
            const enrolledCourses = await Course.find({
                enrolledStudents: studentId,
                isActive: true
            }).select("_id");

            const enrolledCourseIds = enrolledCourses.map(c => c._id);
            if (enrolledCourseIds.length > 0) {
                enrolledMaterials = await Material.find({
                    course: { $in: enrolledCourseIds }
                }).select("title description type resourceUrl");
            }
        }

        const recommendations = weakTopics.map(item => {
            const keywords = item.topic
                .toLowerCase()
                .split(/\s+/)
                .filter(word => word.length > 2);

            const scored = enrolledMaterials
                .map(mat => {
                    const haystack = `${mat.title} ${mat.description}`.toLowerCase();
                    const score = keywords.reduce(
                        (acc, kw) => (haystack.includes(kw) ? acc + 1 : acc),
                        0
                    );
                    return { mat, score };
                })
                .filter(entry => entry.score > 0)
                .sort((a, b) => b.score - a.score)
                .slice(0, 3)
                .map(entry => ({
                    _id: entry.mat._id,
                    title: entry.mat.title,
                    type: entry.mat.type,
                    resourceUrl: entry.mat.resourceUrl
                }));

            return {
                topic: item.topic,
                percentage: item.percentage,
                message: `Your performance in ${item.topic} is below 50% (${item.percentage}%). Please revise this topic and practice more questions.`,
                recommendedMaterials: scored
            };
        });

        res.status(200).json({
            success: true,
            message: "Student analytics fetched successfully",
            totalAssessments: submissions.length,
            topicAnalytics,
            recommendations
        });

    } catch (error) {
        console.error("Student analytics error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch student analytics"
        });
    }
};
const startAssessment = async (req, res) => {
    try {
        const { assessmentId } = req.params;
        const studentId = req.user.id;

        // Find published assessment
        const assessment = await Assessment.findOne({
            _id: assessmentId,
            isPublished: true
        });

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Published assessment not found"
            });
        }

        // Verify student enrollment
        const course = await Course.findOne({
            _id: assessment.course,
            enrolledStudents: studentId,
            isActive: true
        });

        if (!course) {
            return res.status(403).json({
                success: false,
                message: "You are not enrolled in this course"
            });
        }

        // Check existing attempt
        let submission = await Submission.findOne({
            assessment: assessmentId,
            student: studentId
        });

        if (submission) {
            if (submission.submittedAt) {
                return res.status(409).json({
                    success: false,
                    message: "You have already submitted this assessment"
                });
            }

            if (new Date() > submission.expiresAt) {
                return res.status(409).json({
                    success: false,
                    message: "Your assessment time has expired"
                });
            }
        } else {
            const startedAt = new Date();
            const expiresAt = new Date(
                startedAt.getTime() + assessment.duration * 60 * 1000
            );

            try {
                submission = await Submission.create({
                    assessment: assessmentId,
                    student: studentId,
                    startedAt,
                    expiresAt,
                    totalMarks: assessment.totalMarks
                });
            } catch (createErr) {
                // Handle React StrictMode / concurrent double-start cleanly
                if (createErr && createErr.code === 11000) {
                    submission = await Submission.findOne({
                        assessment: assessmentId,
                        student: studentId
                    });
                    if (!submission) throw createErr;
                    if (submission.submittedAt) {
                        return res.status(409).json({
                            success: false,
                            message: "You have already submitted this assessment"
                        });
                    }
                } else {
                    throw createErr;
                }
            }
        }

        // Return questions without correct answers or hidden test cases
        const rawQuestions = await Question.find({
            _id: { $in: assessment.questions },
            status: "approved"
        }).select("type topic difficulty questionText options language constraints starterCode defaultMarks testCases");

        const marksMap = new Map(
            (assessment.questionMarks || []).map(entry => [
                entry.question.toString(),
                entry.marks
            ])
        );

        const formattedQuestions = rawQuestions.map((q) => {
            const qObj = q.toObject();
            const qType = qObj.type || "mcq";
            return {
                _id: qObj._id,
                type: qType,
                topic: qObj.topic,
                difficulty: qObj.difficulty || "Medium",
                questionText: qObj.questionText,
                options: qType === "mcq" ? qObj.options : [],
                language: qObj.language || "python",
                constraints: qObj.constraints || "",
                starterCode: qObj.starterCode || "",
                marks: marksMap.get(qObj._id.toString()) ?? qObj.defaultMarks ?? (qType === "coding" ? 10 : 1),
                sampleTestCases: qType === "coding"
                    ? (qObj.testCases || [])
                        .filter((tc) => !tc.isHidden)
                        .map((tc) => ({
                            input: tc.input,
                            expectedOutput: tc.expectedOutput,
                            explanation: tc.explanation || ""
                        }))
                    : [],
                totalTestCasesCount: qType === "coding" ? (qObj.testCases || []).length : 0
            };
        });

        // Optionally shuffle question order per attempt
        const orderedQuestions = [...formattedQuestions];
        if (assessment.shuffleQuestions) {
            for (let i = orderedQuestions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [orderedQuestions[i], orderedQuestions[j]] = [
                    orderedQuestions[j],
                    orderedQuestions[i]
                ];
            }
        }

        res.status(200).json({
            success: true,
            message: "Assessment started successfully",
            assessmentTitle: assessment.title,
            totalMarks: assessment.totalMarks,
            passingMarks: assessment.passingMarks ?? Math.ceil(assessment.totalMarks * 0.5),
            submissionId: submission._id,
            startedAt: submission.startedAt,
            expiresAt: submission.expiresAt,
            duration: assessment.duration,
            violationCount: submission.violationCount || 0,
            questions: orderedQuestions
        });

    } catch (error) {
        console.error("Start assessment error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to start assessment"
        });
    }
};
const getAssessmentSubmissions = async (req, res) => {
    try {
        const { assessmentId } = req.params;

        const assessment = await Assessment.findById(assessmentId)
            .populate("course", "title instructor");

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found"
            });
        }

        if (assessment.course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view these submissions"
            });
        }

        const submissions = await Submission.find({
            assessment: assessmentId
        })
            .populate("student", "name email")
            .sort({ submittedAt: -1, startedAt: -1 });

        const now = new Date();
        const formattedSubmissions = submissions.map(sub => {
            let status = "In Progress";
            if (sub.submittedAt) {
                status = "Submitted";
            } else if (now > sub.expiresAt) {
                status = "Expired";
            }

            return {
                _id: sub._id,
                student: sub.student,
                startedAt: sub.startedAt,
                expiresAt: sub.expiresAt,
                submittedAt: sub.submittedAt,
                status,
                score: sub.submittedAt ? sub.score : null,
                totalMarks: sub.totalMarks,
                percentage: sub.submittedAt
                    ? Number((sub.percentage ?? 0).toFixed(2))
                    : null,
                resultReleased: Boolean(sub.resultReleased)
            };
        });

        res.status(200).json({
            success: true,
            assessmentTitle: assessment.title,
            courseTitle: assessment.course.title,
            count: formattedSubmissions.length,
            submissions: formattedSubmissions
        });
    } catch (error) {
        console.error("Get assessment submissions error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch assessment submissions"
        });
    }
};

const deleteAssessment = async (req, res) => {
    try {
        const { assessmentId } = req.params;
        const assessment = await Assessment.findById(assessmentId);

        if (!assessment) {
            return res.status(404).json({
                success: false,
                message: "Assessment not found"
            });
        }

        const course = await Course.findById(assessment.course);
        if (!course || course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to delete this assessment"
            });
        }

        await Submission.deleteMany({ assessment: assessmentId });
        await assessment.deleteOne();

        res.status(200).json({
            success: true,
            message: "Assessment deleted successfully"
        });
    } catch (error) {
        console.error("Delete assessment error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to delete assessment"
        });
    }
};

const getInstructorAnalytics = async (req, res) => {
    try {
        const { courseId } = req.query;
        const courseQuery = { instructor: req.user.id };
        if (courseId) courseQuery._id = courseId;

        const courses = await Course.find(courseQuery).select("_id title enrolledStudents");
        const courseIds = courses.map(c => c._id);

        const assessments = await Assessment.find({
            course: { $in: courseIds }
        }).select("_id title course totalMarks passingMarks isPublished");

        const assessmentIds = assessments.map(a => a._id);
        const submissions = await Submission.find({
            assessment: { $in: assessmentIds },
            submittedAt: { $ne: null }
        })
            .populate("student", "name email")
            .populate("assessment", "title totalMarks passingMarks course")
            .populate("answers.question", "topic difficulty correctAnswer");

        const totalSubmissions = submissions.length;
        let passedCount = 0;
        let totalPct = 0;
        const topicMap = {};
        const assessmentMap = {};

        submissions.forEach((sub) => {
            const pct = Number((sub.percentage ?? 0).toFixed(2));
            totalPct += pct;

            const passing =
                sub.assessment?.passingMarks !== null &&
                sub.assessment?.passingMarks !== undefined
                    ? sub.assessment.passingMarks
                    : Math.ceil(sub.totalMarks * 0.5);

            const isPassed = sub.score >= passing;
            if (isPassed) passedCount++;

            const aId = sub.assessment?._id?.toString();
            if (aId) {
                if (!assessmentMap[aId]) {
                    assessmentMap[aId] = {
                        assessmentId: aId,
                        title: sub.assessment.title,
                        submissions: 0,
                        passed: 0,
                        totalPercentage: 0
                    };
                }
                assessmentMap[aId].submissions++;
                if (isPassed) assessmentMap[aId].passed++;
                assessmentMap[aId].totalPercentage += pct;
            }

            (sub.answers || []).forEach((ans) => {
                const q = ans.question;
                if (!q) return;
                const topic = q.topic || "General";
                if (!topicMap[topic]) {
                    topicMap[topic] = { topic, attempted: 0, correct: 0 };
                }
                if (ans.selectedOption !== undefined) {
                    topicMap[topic].attempted++;
                    if (ans.selectedOption === q.correctAnswer) {
                        topicMap[topic].correct++;
                    }
                }
            });
        });

        const topicAnalytics = Object.values(topicMap)
            .map((t) => ({
                ...t,
                percentage:
                    t.attempted > 0
                        ? Number(((t.correct / t.attempted) * 100).toFixed(2))
                        : 0
            }))
            .sort((a, b) => a.percentage - b.percentage);

        const assessmentSummary = Object.values(assessmentMap).map((a) => ({
            assessmentId: a.assessmentId,
            title: a.title,
            submissions: a.submissions,
            passed: a.passed,
            failed: a.submissions - a.passed,
            averagePercentage: Number((a.totalPercentage / a.submissions).toFixed(2))
        }));

        const recentSubmissions = submissions
            .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt))
            .slice(0, 50)
            .map((sub) => {
                const passing =
                    sub.assessment?.passingMarks !== null &&
                    sub.assessment?.passingMarks !== undefined
                        ? sub.assessment.passingMarks
                        : Math.ceil(sub.totalMarks * 0.5);
                return {
                    _id: sub._id,
                    studentName: sub.student?.name || "Unknown",
                    studentEmail: sub.student?.email || "-",
                    assessmentTitle: sub.assessment?.title || "-",
                    score: sub.score,
                    totalMarks: sub.totalMarks,
                    passingMarks: passing,
                    percentage: Number((sub.percentage ?? 0).toFixed(2)),
                    status: sub.score >= passing ? "Passed" : "Needs Improvement",
                    resultReleased: Boolean(sub.resultReleased),
                    submittedAt: sub.submittedAt
                };
            });

        res.status(200).json({
            success: true,
            overview: {
                totalCourses: courses.length,
                totalAssessments: assessments.length,
                totalSubmissions,
                passedCount,
                failedCount: totalSubmissions - passedCount,
                averagePercentage:
                    totalSubmissions > 0
                        ? Number((totalPct / totalSubmissions).toFixed(2))
                        : 0,
                passRate:
                    totalSubmissions > 0
                        ? Number(((passedCount / totalSubmissions) * 100).toFixed(2))
                        : 0
            },
            topicAnalytics,
            assessmentSummary,
            recentSubmissions
        });
    } catch (error) {
        console.error("Instructor analytics error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to fetch instructor analytics"
        });
    }
};

const runAssessmentCode = async (req, res) => {
    try {
        const { assessmentId } = req.params;
        const { questionId, code, language } = req.body;
        const studentId = req.user.id;

        if (!questionId || code === undefined) {
            return res.status(400).json({
                success: false,
                message: "Please provide questionId and code"
            });
        }

        const submission = await Submission.findOne({
            assessment: assessmentId,
            student: studentId
        });

        if (!submission || submission.submittedAt) {
            return res.status(400).json({
                success: false,
                message: "No active assessment attempt found"
            });
        }

        const assessment = await Assessment.findById(assessmentId);
        if (!assessment || !assessment.questions.some(q => q.toString() === String(questionId))) {
            return res.status(404).json({
                success: false,
                message: "Question not found in this assessment"
            });
        }

        const question = await Question.findById(questionId);
        if (!question || question.type !== "coding") {
            return res.status(400).json({
                success: false,
                message: "Selected question is not a coding question"
            });
        }

        const sampleTests = (question.testCases || []).filter(tc => !tc.isHidden);
        const start = Date.now();
        const evaluation = await evaluateCodeAgainstTests(
            language || question.language || "python",
            code,
            sampleTests
        );
        const executionMs = Date.now() - start;

        res.status(200).json({
            success: true,
            executionMs,
            passedCount: evaluation.passedCount,
            totalCount: evaluation.totalCount,
            results: evaluation.results
        });
    } catch (error) {
        console.error("Run assessment code error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to execute code"
        });
    }
};

module.exports = {
    createAssessment,
    getInstructorAssessments,
    publishAssessment,
    deleteAssessment,
    getStudentAssessments,
    startAssessment,
    runAssessmentCode,
    submitAssessment,
    releaseAssessmentResults,
    getStudentResult,
    getStudentAnalytics,
    getAssessmentSubmissions,
    getInstructorAnalytics
};