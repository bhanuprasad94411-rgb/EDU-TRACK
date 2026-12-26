const express = require('express');
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const ctrl = require('../controllers/userController');

const router = express.Router();

router.use(protect);
router.get('/', authorize('admin', 'instructor'), ctrl.listUsers);
router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('role').isIn(['admin', 'instructor', 'student']).withMessage('Invalid role'),
  ],
  validateRequest,
  ctrl.createUser
);
router.put('/:id', authorize('admin'), ctrl.updateUser);
router.delete('/:id', authorize('admin'), ctrl.deleteUser);

module.exports = router;
