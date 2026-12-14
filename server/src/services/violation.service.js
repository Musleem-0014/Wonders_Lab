/**
 * Violation Service — Anti-Cheat Event Logging
 *
 * Records exam violations (tab switches, fullscreen exits, etc.)
 * and provides endpoint for auto-submit trigger from the frontend
 * when the violation threshold is exceeded.
 */

const { dbRun, dbGet, dbAll } = require('../database/helpers');
const EngineService = require('./engine.service');

// Threshold: after this many violations in a category, the exam is auto-submitted
const VIOLATION_THRESHOLDS = {
    tab_switch: 3,
    fullscreen_exit: 3,
};

class ViolationService {

    /**
     * Log a single violation event.
     * Returns the total count of this event type for the attempt
     * so the frontend can track thresholds without extra round-trips.
     */
    static logViolation(studentId, attemptId, eventType, description = '') {
        // Verify the attempt is still in-progress
        const attempt = dbGet(
            `SELECT id, status, student_id FROM attempts WHERE id = ? AND student_id = ?`,
            [attemptId, studentId]
        );

        if (!attempt) throw new Error('Attempt not found or does not belong to this student');
        if (attempt.status === 'submitted') {
            // Silently ignore — exam already done
            return { already_submitted: true, violation_count: 0 };
        }

        // Insert the violation
        dbRun(
            `INSERT INTO exam_violations (student_id, attempt_id, event_type, description)
             VALUES (?, ?, ?, ?)`,
            [studentId, attemptId, eventType, description]
        );

        // Return running count for this specific event type
        const { count } = dbGet(
            `SELECT COUNT(*) as count FROM exam_violations
             WHERE attempt_id = ? AND event_type = ?`,
            [attemptId, eventType]
        );

        const threshold = VIOLATION_THRESHOLDS[eventType] || null;
        const should_auto_submit = threshold !== null && count >= threshold;

        return {
            already_submitted: false,
            event_type: eventType,
            violation_count: count,
            threshold,
            should_auto_submit,
        };
    }

    /**
     * Perform an auto-submit due to repeated violations.
     * Uses the engine service so scoring is identical to a normal submit.
     */
    static autoSubmit(studentId, attemptId, answers, reason) {
        const attempt = dbGet(
            `SELECT id, status, student_id FROM attempts WHERE id = ? AND student_id = ?`,
            [attemptId, studentId]
        );

        if (!attempt) throw new Error('Attempt not found');
        if (attempt.status === 'submitted') {
            return { already_submitted: true };
        }

        // Log the auto-submit violation event
        dbRun(
            `INSERT INTO exam_violations (student_id, attempt_id, event_type, description)
             VALUES (?, ?, 'auto_submitted', ?)`,
            [studentId, attemptId, reason || 'Threshold exceeded']
        );

        // Delegate to engine service for consistent scoring
        const result = EngineService.submitExam(attemptId, answers || []);
        return { ...result, auto_submitted: true, reason };
    }

    /**
     * Retrieve all violations for an attempt (for admin review).
     */
    static getViolationsForAttempt(attemptId) {
        return dbAll(
            `SELECT ev.id, ev.event_type, ev.description, ev.created_at,
                    s.full_name AS student_name, s.access_code
             FROM exam_violations ev
             JOIN students s ON ev.student_id = s.id
             WHERE ev.attempt_id = ?
             ORDER BY ev.created_at ASC`,
            [attemptId]
        );
    }

    /**
     * Summary: count per event type for a given attempt.
     */
    static getViolationSummary(attemptId) {
        return dbAll(
            `SELECT event_type, COUNT(*) as count
             FROM exam_violations
             WHERE attempt_id = ?
             GROUP BY event_type`,
            [attemptId]
        );
    }
}

module.exports = ViolationService;
