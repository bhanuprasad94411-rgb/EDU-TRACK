
const express = require("express");
const router = express.Router();
const {
    createQuestion,
    getCourseQuestions,
    updateQuestionStatus,
    updateQuestion,
    deleteQuestion,
    generateQuestionsWithAI,
    generateCodingQuestionWithAI
} = require("../controllers/questionController");
const {
    authenticateUser,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Instructor creates a question
router.post(
    "/",
    authenticateUser,
    authorizeRoles("instructor"),
    createQuestion
);
// Generate questions using Gemini AI - Instructor only
router.post(
    "/generate-ai",
    authenticateUser,
    authorizeRoles("instructor"),
    generateQuestionsWithAI
);
// Generate coding question with sample & hidden test cases using Gemini AI - Instructor only
router.post(
    "/generate-ai-coding",
    authenticateUser,
    authorizeRoles("instructor"),
    generateCodingQuestionWithAI
);
// Instructor views questions
router.get(
    "/course/:courseId",
    authenticateUser,
    authorizeRoles("instructor"),
    getCourseQuestions
);

// Instructor approves or rejects a question
router.patch(
    "/:questionId/status",
    authenticateUser,
    authorizeRoles("instructor"),
    updateQuestionStatus
);

// Instructor edits a question
router.put(
    "/:questionId",
    authenticateUser,
    authorizeRoles("instructor"),
    updateQuestion
);

// Instructor deletes a question
router.delete(
    "/:questionId",
    authenticateUser,
    authorizeRoles("instructor"),
    deleteQuestion
);

module.exports = router;
