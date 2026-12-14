const AttemptService = require('../services/attempt.service');

class AttemptController {
    /**
     * Called by the student to begin an exam session.
     */
    static startAttempt(req, res) {
        try {
            const { student_id, year } = req.body;
            const attempt = AttemptService.startAttempt(student_id, year);
            res.status(201).json({ success: true, data: attempt });
        } catch (err) {
            if (err.message.includes('Maximum attempts reached')) {
                return res.status(403).json({ success: false, error: err.message });
            }
            res.status(500).json({ success: false, error: err.message });
        }
    }

    /**
     * Called by students/admins to fetch previous history.
     */
    static getAttempts(req, res) {
        try {
            const { student_id } = req.query;
            if (!student_id) return res.status(400).json({ success: false, error: 'student_id required' });

            const attempts = AttemptService.getStudentAttempts(student_id);
            res.json({ success: true, data: attempts });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = AttemptController;
