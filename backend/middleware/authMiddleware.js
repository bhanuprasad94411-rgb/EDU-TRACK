
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify whether the user is logged in
const authenticateUser = async (req, res, next) => {
    try {
        // Get token from request header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login first."
            });
        }

        const token = authHeader.split(" ")[1];

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Always load fresh role from database so role changes take effect immediately
        const currentUser = await User.findById(decoded.id).select("_id role");
        if (!currentUser) {
            return res.status(401).json({
                success: false,
                message: "User account not found. Please login again."
            });
        }

        // Store authenticated user information
        req.user = {
            id: currentUser._id.toString(),
            role: currentUser.role
        };

        // Continue to the next function
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

// Check whether the user has the required role
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this resource"
            });
        }

        next();
    };
};

module.exports = {
    authenticateUser,
    authorizeRoles
};
