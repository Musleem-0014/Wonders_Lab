/**
 * Exam Engine Routes — mounted at /api/exam
 * All routes here are student-facing (no admin token required).
 */
const express = require('express');
const router = express.Router();
const EngineController = require('../controllers/engine.controller');

// GET  /api/exam/subjects?exam_type=JAMB&year=2023 — available selectable subjects
router.get('/subjects', EngineController.getAvailableSubjects);

// POST /api/exam/save-answer
router.post('/save-answer', EngineController.saveAnswer);

// POST /api/exam/start   — begin exam (validates subjects, creates attempt, returns questions)
router.post('/start', EngineController.startExam);

// POST /api/exam/submit  — submit all answers, get scored result
router.post('/submit', EngineController.submitExam);

// GET /api/exam/questions — returns categorized and grouped questions for an attempt
router.get('/questions', EngineController.getQuestions);

module.exports = router;
