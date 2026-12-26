const express = require('express');
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const ctrl = require('../controllers/topicController');

const router = express.Router();

router.use(protect);
router.get('/', ctrl.listTopics);
router.post(
  '/',
  authorize('admin', 'instructor'),
  [
    body('course').notEmpty().withMessage('Course is required'),
    body('title').trim().notEmpty().withMessage('Topic title is required'),
  ],
  validateRequest,
  ctrl.createTopic
);
router.put('/:id', authorize('admin', 'instructor'), ctrl.updateTopic);
router.delete('/:id', authorize('admin', 'instructor'), ctrl.deleteTopic);

module.exports = router;
