const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/analyticsController');

const router = express.Router();

router.use(protect);
router.get('/admin', authorize('admin'), ctrl.getAdminAnalytics);
router.get('/instructor', authorize('admin', 'instructor'), ctrl.getInstructorAnalytics);
router.get('/student', authorize('student'), ctrl.getStudentAnalytics);
router.get('/student/:studentId', authorize('admin', 'instructor'), ctrl.getStudentAnalytics);
router.get('/reports/export', authorize('admin', 'instructor'), ctrl.exportReportCsv);

module.exports = router;
