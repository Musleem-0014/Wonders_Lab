/**
 * Violation Routes — mounted at /api/violations
 *
 * Student-facing:  POST /log, POST /auto-submit (no auth needed, uses student_id from body)
 * Admin-facing:    GET  /attempt/:attemptId  (protected)
 */
const express = require('express');
const router = express.Router();
const ViolationController = require('../controllers/violation.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');

// ── Student-facing ─────────────────────────────────────────────────────────────
// Log a single violation event (tab switch, fullscreen exit, etc.)
router.post('/log', ViolationController.logViolation);

// Auto-submit exam when threshold is exceeded
router.post('/auto-submit', ViolationController.autoSubmit);

// ── Admin-facing ───────────────────────────────────────────────────────────────
// Get full violation audit trail for an attempt
router.get('/attempt/:attemptId', verifyAdmin, ViolationController.getViolationsForAttempt);

module.exports = router;
