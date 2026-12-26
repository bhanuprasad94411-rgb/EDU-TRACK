const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { uploadPdf } = require('../middleware/upload');
const ctrl = require('../controllers/materialController');

const router = express.Router();

router.use(protect);
router.get('/', ctrl.listMaterials);
router.post('/', authorize('admin', 'instructor'), uploadPdf.single('file'), ctrl.createMaterial);
router.put('/:id', authorize('admin', 'instructor'), ctrl.updateMaterial);
router.delete('/:id', authorize('admin', 'instructor'), ctrl.deleteMaterial);
router.post('/:id/view', ctrl.recordView);

module.exports = router;
