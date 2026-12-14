/**
 * Question Routes — All routes protected (admin only)
 * Mounted at /api/questions
 */
const express = require('express');
const router = express.Router();
const QuestionController = require('../controllers/question.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');
const imageUpload = require('../middlewares/image.upload.middleware');

// All question routes require admin JWT
router.use(verifyAdmin);

router.get('/stats', QuestionController.getStats);
router.get('/', QuestionController.list);
router.get('/:id', QuestionController.getById);
router.post('/', QuestionController.create);
router.put('/:id', QuestionController.update);
router.delete('/:id', QuestionController.delete);
router.post('/bulk-upload', upload.single('file'), QuestionController.bulkUpload);

// ── Image Upload for a question diagram ─────────────────────────────────────
router.post('/:id/image', imageUpload.single('image'), QuestionController.uploadImage);
router.delete('/:id/image', QuestionController.deleteImage);

module.exports = router;
