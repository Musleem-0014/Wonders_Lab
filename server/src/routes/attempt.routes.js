/**
 * Attempt Routes
 * Handling exam starts, autosubmits, capturing stats.
 */
const express = require('express');
const router = express.Router();
const AttemptController = require('../controllers/attempt.controller');

// GET /api/attempts?student_id= — Fetch a student history
router.get('/', AttemptController.getAttempts);

// POST /api/attempts/start — Students initiate a new exam session
router.post('/start', AttemptController.startAttempt);

module.exports = router;
