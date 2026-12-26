const express = require("express");
const router = express.Router();
const {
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
} = require("../controllers/assessmentController");
const {
    authenticateUser,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Create assessment
router.post("/", authenticateUser, authorizeRoles("instructor"), createAssessment);
// Get instructor assessments
router.get(
    "/instructor",
    authenticateUser,
    authorizeRoles("instructor"),
    getInstructorAssessments
);
// Get instructor performance analytics & reporting
router.get(
    "/instructor/analytics",
    authenticateUser,
    authorizeRoles("instructor"),
    getInstructorAnalytics
);
// Publish assessment
router.patch("/:assessmentId/publish", authenticateUser, authorizeRoles("instructor"), publishAssessment);
// Delete assessment
router.delete("/:assessmentId", authenticateUser, authorizeRoles("instructor"), deleteAssessment);


// Get student assessments
router.get(
    "/student",
    authenticateUser,
    authorizeRoles("student"),
    getStudentAssessments
);
// Get student performance analytics
router.get(
    "/student/analytics",
    authenticateUser,
    authorizeRoles("student"),
    getStudentAnalytics
);
// Start assessment
router.post("/:assessmentId/start", authenticateUser, authorizeRoles("student"), startAssessment);

// Run code against sample test cases during active assessment
router.post("/:assessmentId/run-code", authenticateUser, authorizeRoles("student"), runAssessmentCode);

// Submit assessment
router.post("/:assessmentId/submit", authenticateUser, authorizeRoles("student"), submitAssessment);

// Get instructor assessment submissions for monitoring
router.get(
    "/:assessmentId/submissions",
    authenticateUser,
    authorizeRoles("instructor"),
    getAssessmentSubmissions
);

// Release results
router.patch("/:assessmentId/release-results", authenticateUser, authorizeRoles("instructor"), releaseAssessmentResults);

// Get student result
router.get("/:assessmentId/result", authenticateUser, authorizeRoles("student"), getStudentResult);

module.exports = router;