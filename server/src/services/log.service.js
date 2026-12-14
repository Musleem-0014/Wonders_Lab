const { dbRun } = require('../database/helpers');

class LogService {
    /**
     * Logs admin actions for auditing and real-world system integrity.
     * @param {string} adminUsername - The admin performing the action
     * @param {string} action - Generic action descriptor (e.g. "CREATED_STUDENT", "RESET_ATTEMPTS")
     * @param {string} target - Descriptive target (e.g. "student: John Doe")
     * @param {number|string} targetId - ID of the target modified/deleted
     */
    static logAction(adminUsername, action, target, targetId = null) {
        try {
            dbRun(
                'INSERT INTO admin_logs (admin_username, action, target, target_id) VALUES (?, ?, ?, ?)',
                [adminUsername, action, target, targetId]
            );
        } catch (err) {
            console.error('[LOG ERROR] Failed to write admin activity log:', err.message);
        }
    }
}

module.exports = LogService;
