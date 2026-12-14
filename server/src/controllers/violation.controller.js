/**
 * Violation Controller
 * Handles HTTP layer for anti-cheat violation logging and auto-submit triggers.
 */

const ViolationService = require('../services/violation.service');

class ViolationController {

    /**
     * POST /api/violations/log
     * Body: { student_id, attempt_id, event_type, description? }
     * Returns the running violation count and whether auto-submit should fire.
     */
    static async logViolation(req, res, next) {
        try {
            const { student_id, attempt_id, event_type, description } = req.body;

            if (!student_id || !attempt_id || !event_type) {
                return res.status(400).json({
                    success: false,
                    error: 'student_id, attempt_id, and event_type are required',
                });
            }

            const result = ViolationService.logViolation(
                Number(student_id),
                Number(attempt_id),
                event_type,
                description || ''
            );

            return res.json({ success: true, data: result });
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/violations/auto-submit
     * Body: { student_id, attempt_id, answers, reason }
     * Triggered by frontend when threshold is exceeded — submits the exam.
     */
    static async autoSubmit(req, res, next) {
        try {
            const { student_id, attempt_id, answers, reason } = req.body;

            if (!student_id || !attempt_id) {
                return res.status(400).json({
                    success: false,
                    error: 'student_id and attempt_id are required',
                });
            }

            const result = ViolationService.autoSubmit(
                Number(student_id),
                Number(attempt_id),
                answers || [],
                reason || 'Anti-cheat threshold exceeded'
            );

            return res.json({ success: true, data: result });
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/violations/attempt/:attemptId
     * Admin route — returns full violation log for a specific attempt.
     */
    static async getViolationsForAttempt(req, res, next) {
        try {
            const { attemptId } = req.params;
            const violations = ViolationService.getViolationsForAttempt(Number(attemptId));
            const summary = ViolationService.getViolationSummary(Number(attemptId));

            return res.json({ success: true, data: { violations, summary } });
        } catch (err) {
            next(err);
        }
    }
}

module.exports = ViolationController;
