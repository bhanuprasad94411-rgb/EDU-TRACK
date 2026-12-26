const express = require('express');
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const ctrl = require('../controllers/assessmentController');

const router = express.Router();

router.use(protect);
router.get('/', ctrl.listAssessments);
router.get('/results/my', authorize('student'), ctrl.listMyResults);
router.get('/results/:resultId', ctrl.getResult);

router.get('/:id', ctrl.getAssessment);
router.post(
  '/',
  authorize('admin', 'instructor'),
  [
    body('title').trim().notEmpty().withMessage('Assessment title is required'),
    body('course').notEmpty().withMessage('Course is required'),
    body('durationMinutes').isInt({ min: 1 }).withMessage('Duration must be at least 1 minute'),
  ],
  validateRequest,
  ctrl.createAssessment
);
router.put('/:id', authorize('admin', 'instructor'), ctrl.updateAssessment);
router.patch('/:id/publish', authorize('admin', 'instructor'), ctrl.publishAssessment);
router.patch('/:id/release-results', authorize('admin', 'instructor'), ctrl.toggleResultsRelease);
router.delete('/:id', authorize('admin', 'instructor'), ctrl.deleteAssessment);
router.get('/:id/submissions', authorize('admin', 'instructor'), ctrl.listAssessmentSubmissions);

// Student attempt flow
router.post('/:id/start', authorize('student'), ctrl.startAttempt);
router.put('/:id/attempt/progress', authorize('student'), ctrl.saveAttemptProgress);
router.post('/:id/submit', authorize('student'), ctrl.submitAttempt);

module.exports = router;
