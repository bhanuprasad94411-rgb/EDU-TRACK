const express = require('express');
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const ctrl = require('../controllers/questionController');

const router = express.Router();

router.use(protect);
router.use(authorize('admin', 'instructor'));

router.get('/', ctrl.listQuestions);
router.post(
  '/',
  [
    body('course').notEmpty().withMessage('Course is required'),
    body('topic').notEmpty().withMessage('Topic is required'),
    body('questionText').trim().notEmpty().withMessage('Question text is required'),
    body('options').isArray({ min: 4, max: 4 }).withMessage('Exactly 4 options are required'),
    body('correctAnswerIndex').isInt({ min: 0, max: 3 }).withMessage('Correct option index must be 0-3'),
  ],
  validateRequest,
  ctrl.createQuestion
);
router.post(
  '/generate-ai',
  [
    body('courseId').notEmpty().withMessage('Course is required'),
    body('topicId').notEmpty().withMessage('Topic is required'),
  ],
  validateRequest,
  ctrl.generateAIQuestions
);
router.post('/bulk-delete', ctrl.bulkDeleteQuestions);
router.patch('/bulk-status', ctrl.bulkUpdateQuestionStatus);
router.post('/:id/regenerate', ctrl.regenerateSingleQuestion);
router.put('/:id', ctrl.updateQuestion);
router.patch('/:id/approve', ctrl.approveQuestion);
router.delete('/:id', ctrl.deleteQuestion);

module.exports = router;
