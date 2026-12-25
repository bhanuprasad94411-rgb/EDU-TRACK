
const express = require("express");

const router = express.Router();

const {
    registerUser,
    loginUser,
    getCurrentUser,
    updateProfile,
    changePassword
} = require("../controllers/authController");

const {
    authenticateUser
} = require("../middleware/authMiddleware");

// Public routes
router.post("/register", registerUser);
router.post("/login", loginUser);

// Protected routes
router.get("/me", authenticateUser, getCurrentUser);
router.put("/profile", authenticateUser, updateProfile);
router.put("/password", authenticateUser, changePassword);

module.exports = router;
