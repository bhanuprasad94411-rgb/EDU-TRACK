
const express = require("express");
const router = express.Router();

const {
    getAdminDashboard,
    getAllUsers,
    updateUserRole,
    getAllCoursesAdmin,
    updateCourseStatusAdmin
} = require("../controllers/adminController");
const {
    authenticateUser,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin dashboard statistics
router.get(
    "/dashboard",
    authenticateUser,
    authorizeRoles("admin"),
    getAdminDashboard
);

// Get all registered users
router.get(
    "/users",
    authenticateUser,
    authorizeRoles("admin"),
    getAllUsers
);
router.patch(
    "/users/:userId/role",
    authenticateUser,
    authorizeRoles("admin"),
    updateUserRole
);

// Course management routes (Admin)
router.get(
    "/courses",
    authenticateUser,
    authorizeRoles("admin"),
    getAllCoursesAdmin
);
router.patch(
    "/courses/:courseId/status",
    authenticateUser,
    authorizeRoles("admin"),
    updateCourseStatusAdmin
);
module.exports = router;
