
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// USER REGISTRATION
const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Check required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide name, email and password"
            });
        }

        // Validate password length
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        // Check whether user already exists
        const existingUser = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create new student account
        const newUser = await User.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password: hashedPassword,
            role: "student"
        });

        res.status(201).json({
            success: true,
            message: "Registration successful",
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        });

    } catch (error) {
        console.error("Registration error:", error.message);

        res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    }
};

// USER LOGIN
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide email and password"
            });
        }

        // Find user by email
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Compare entered password with hashed password
        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Generate authentication token
        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                _id: user._id,
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatarUrl: user.avatarUrl || "",
                githubUrl: user.githubUrl || "",
                linkedinUrl: user.linkedinUrl || ""
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

const getCurrentUser = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.status(200).json({
            success: true,
            user: {
                ...user.toObject(),
                id: user._id
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch user profile"
        });
    }
};

const isValidHttpUrl = (value) => {
    if (!value) return true;
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

// UPDATE PROFILE (name, email, avatarUrl, githubUrl, linkedinUrl)
const updateProfile = async (req, res) => {
    try {
        const { name, email, avatarUrl, githubUrl, linkedinUrl } = req.body;

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (name !== undefined) {
            const trimmedName = String(name).trim();
            if (!trimmedName) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty"
                });
            }
            user.name = trimmedName;
        }

        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();
            if (!normalizedEmail) {
                return res.status(400).json({
                    success: false,
                    message: "Email cannot be empty"
                });
            }
            if (normalizedEmail !== user.email) {
                const duplicate = await User.findOne({
                    email: normalizedEmail,
                    _id: { $ne: user._id }
                });
                if (duplicate) {
                    return res.status(409).json({
                        success: false,
                        message: "Email is already in use by another account"
                    });
                }
                user.email = normalizedEmail;
            }
        }

        if (user.role === "student" && githubUrl !== undefined) {
            const trimmedGh = String(githubUrl).trim();
            if (!isValidHttpUrl(trimmedGh)) {
                return res.status(400).json({
                    success: false,
                    message: "GitHub URL must start with http:// or https://"
                });
            }
            user.githubUrl = trimmedGh;
        }

        if (user.role === "student" && linkedinUrl !== undefined) {
            const trimmedLi = String(linkedinUrl).trim();
            if (!isValidHttpUrl(trimmedLi)) {
                return res.status(400).json({
                    success: false,
                    message: "LinkedIn URL must start with http:// or https://"
                });
            }
            user.linkedinUrl = trimmedLi;
        }

        if (avatarUrl !== undefined) {
            const avatarStr = String(avatarUrl);
            if (
                avatarStr !== "" &&
                !avatarStr.startsWith("data:image/") &&
                !isValidHttpUrl(avatarStr)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid profile picture format"
                });
            }
            if (avatarStr.length > 3500000) {
                return res.status(400).json({
                    success: false,
                    message: "Profile picture must be smaller than 2 MB"
                });
            }
            user.avatarUrl = avatarStr;
        }

        await user.save();

        const safeUser = user.toObject();
        delete safeUser.password;
        safeUser.id = user._id;

        res.status(200).json({
            success: true,
            message: "Profile updated successfully!",
            user: safeUser
        });
    } catch (error) {
        console.error("Update profile error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to update profile"
        });
    }
};

// CHANGE PASSWORD
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Please provide both current and new passwords"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "New password must contain at least 8 characters"
            });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect"
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password updated successfully!"
        });
    } catch (error) {
        console.error("Change password error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to update password"
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getCurrentUser,
    updateProfile,
    changePassword
};
