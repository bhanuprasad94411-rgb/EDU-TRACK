const Activity = require('../models/Activity');

const logActivity = async ({ user, role, action, entityType = '', entityId = null, description, metadata = {} }) => {
  try {
    await Activity.create({
      user: user || null,
      role: role || 'system',
      action,
      entityType,
      entityId,
      description,
      metadata,
    });
  } catch (err) {
    console.warn('Activity log failed:', err.message);
  }
};

module.exports = { logActivity };
