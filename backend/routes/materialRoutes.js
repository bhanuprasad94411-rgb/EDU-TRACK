
const express = require("express");
const router = express.Router();

const {
    addMaterial,
    getCourseMaterials,
    updateMaterial,
    deleteMaterial
} = require("../controllers/materialController");

const {
    authenticateUser,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Instructor adds course material
router.post(
    "/",
    authenticateUser,
    authorizeRoles("instructor"),
    addMaterial
);

// Student or instructor views course materials
router.get(
    "/:courseId",
    authenticateUser,
    getCourseMaterials
);

// Instructor updates course material
router.put(
    "/:materialId",
    authenticateUser,
    authorizeRoles("instructor"),
    updateMaterial
);

// Instructor deletes course material
router.delete(
    "/:materialId",
    authenticateUser,
    authorizeRoles("instructor"),
    deleteMaterial
);

module.exports = router;
