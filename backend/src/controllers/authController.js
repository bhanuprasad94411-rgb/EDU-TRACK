const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { logActivity } = require('../utils/activityLogger');

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, department = '', bio = '', studentId = '' } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(password);
    // Self-registration always defaults to student role for security
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'student',
      department,
      bio,
      studentId: studentId || `ET-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    });

    const token = signToken(user);
    await logActivity({
      user: user._id,
      role: user.role,
      action: 'user_registered',
      entityType: 'User',
      entityId: user._id,
      description: `New student registered: ${user.name} (${user.email})`,
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact an administrator.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    await logActivity({
      user: user._id,
      role: user.role,
      action: 'user_login',
      entityType: 'User',
      entityId: user._id,
      description: `${user.name} signed in as ${user.role}`,
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};

exports.updateProfile = async (req, res, next) => {
  try {
    const allowed = ['name', 'department', 'bio', 'phone', 'githubUrl', 'linkedinUrl'];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) updates[field] = String(req.body[field]).trim();
    }

    for (const urlField of ['githubUrl', 'linkedinUrl']) {
      if (updates[urlField] && !/^https?:\/\//i.test(updates[urlField])) {
        return res.status(400).json({
          success: false,
          message: `Please enter a valid ${urlField === 'githubUrl' ? 'GitHub' : 'LinkedIn'} URL starting with http:// or https://.`,
        });
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'profile_updated',
      entityType: 'User',
      entityId: user._id,
      description: `${user.name} updated their profile details`,
    });

    res.json({ success: true, message: 'Profile updated successfully.', user });
  } catch (err) {
    next(err);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select a valid image file.' });
    }
    const avatarUrl = `/uploads/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Profile photo updated successfully.',
      user,
    });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash +password');
    const isMatch = await user.comparePassword(currentPassword || '');
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};
