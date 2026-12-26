const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/recommendationController');

const router = express.Router();

router.use(protect);
router.use(authorize('student'));
router.get('/', ctrl.listMyRecommendations);
router.patch('/:id/view', ctrl.markViewed);

module.exports = router;
