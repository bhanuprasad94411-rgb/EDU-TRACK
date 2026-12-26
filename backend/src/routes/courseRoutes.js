const express = require('express');
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const ctrl = require('../controllers/courseController');

const router = express.Router();

router.use(protect);
router.get('/', ctrl.listCourses);
router.get('/pending-requests', authorize('admin', 'instructor'), ctrl.listPendingRequests);
router.get('/:id', ctrl.getCourse);
router.post(
  '/',
  authorize('admin', 'instructor'),
  [
    body('title').trim().notEmpty().withMessage('Course title is required'),
    body('code').trim().notEmpty().withMessage('Course code is required'),
    body('description').trim().notEmpty().withMessage('Course description is required'),
  ],
  validateRequest,
  ctrl.createCourse
);
router.put('/:id', authorize('admin', 'instructor'), ctrl.updateCourse);
router.delete('/:id', authorize('admin'), ctrl.deleteCourse);
router.post('/:id/request-enrollment', authorize('student'), ctrl.requestEnrollment);
router.patch('/:id/enroll/:studentId/review', authorize('admin', 'instructor'), ctrl.reviewEnrollment);
router.post('/:id/enroll', authorize('admin', 'instructor'), ctrl.enrollStudent);
router.delete('/:id/enroll/:studentId', authorize('admin', 'instructor'), ctrl.unenrollStudent);
router.post('/:id/materials/:materialId/progress', authorize('student'), ctrl.toggleMaterialProgress);

module.exports = router;
