const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const { logActivity } = require('../utils/activityLogger');

exports.listUsers = async (req, res, next) => {
  try {
    const {
      role,
      search = '',
      status = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = req.query;

    const filter = {};
    if (role && ['admin', 'instructor', 'student'].includes(role)) filter.role = role;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;

    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { department: rx }, { studentId: rx }];
    }

    const allowedSort = ['name', 'email', 'createdAt', 'department', 'lastLoginAt'];
    const sortField = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100);

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ [sortField]: sortDir })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: users,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.createUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'student', department = '', studentId = '', phone = '', bio = '' } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(password || 'EduTrack@123');
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role,
      department,
      phone,
      bio,
      studentId:
        role === 'student'
          ? studentId || `ET-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
          : '',
    });

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: `${role}_created`,
      entityType: 'User',
      entityId: user._id,
      description: `Added ${role} "${user.name}" (${user.email})`,
    });

    res.status(201).json({ success: true, message: `${role} added successfully.`, data: user });
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const allowed = ['name', 'email', 'department', 'studentId', 'phone', 'bio', 'isActive', 'role'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (req.body.password && req.body.password.length >= 6) {
      updates.passwordHash = await User.hashPassword(req.body.password);
    }

    const user = await User.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'user_updated',
      entityType: 'User',
      entityId: user._id,
      description: `Updated ${user.role} "${user.name}"`,
    });

    res.json({ success: true, message: 'User updated successfully.', data: user });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (String(id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own admin account.' });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'student') {
      await Enrollment.deleteMany({ student: user._id });
    }

    await logActivity({
      user: req.user._id,
      role: req.user.role,
      action: 'user_deleted',
      entityType: 'User',
      entityId: user._id,
      description: `Deleted ${user.role} "${user.name}"`,
    });

    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
