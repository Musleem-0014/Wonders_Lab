/**
 * Exam Routes
 */
const express = require('express');
const router = express.Router();
const ExamController = require('../controllers/exam.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');

// Public route for students to see available exam years based on active settings
router.get('/available', ExamController.getAvailableYears);

// --- Admin Protected Routes below ---
router.use(verifyAdmin);

// Subjects
router.get('/subjects', ExamController.getSubjects);
router.post('/subjects', ExamController.createSubject);

// Exams
router.get('/', ExamController.getExams);
router.post('/', ExamController.createExam);
router.get('/:id', ExamController.getExamById);
router.post('/:id/subjects', ExamController.linkSubject);

module.exports = router;
