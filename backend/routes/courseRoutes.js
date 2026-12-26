
const express = require("express");

const router = express.Router();

const {
    createCourse,
    updateCourse,
    getAllCourses,
    enrollCourse,
    getEnrollmentRequests,
    reviewEnrollmentRequest,
    removeEnrolledStudent
} = require("../controllers/courseController");

const {
    authenticateUser,
    authorizeRoles
} = require("../middleware/authMiddleware");

// View courses - all logged-in users
router.get(
    "/",
    authenticateUser,
    getAllCourses
);

// Create course - Instructor only
router.post(
    "/",
    authenticateUser,
    authorizeRoles("instructor"),
    createCourse
);

// Update course - Instructor only
router.put(
    "/:courseId",
    authenticateUser,
    authorizeRoles("instructor"),
    updateCourse
);

// View pending enrollment requests - Instructor only
router.get(
    "/enrollment-requests",
    authenticateUser,
    authorizeRoles("instructor"),
    getEnrollmentRequests
);

// Approve or reject enrollment request - Instructor only
router.patch(
    "/:courseId/enrollments/:studentId",
    authenticateUser,
    authorizeRoles("instructor"),
    reviewEnrollmentRequest
);

// Remove an enrolled student from course - Instructor only
router.delete(
    "/:courseId/enrollments/:studentId",
    authenticateUser,
    authorizeRoles("instructor"),
    removeEnrolledStudent
);

// Enroll course (submits request for instructor approval) - Student only
router.post(
    "/:courseId/enroll",
    authenticateUser,
    authorizeRoles("student"),
    enrollCourse
);

module.exports = router;
