const { dbGet, dbRun, dbAll } = require('../database/helpers');

class AttemptService {
    /**
     * Starts a new exam attempt and implements the Active Exam Snapshot pattern.
     * Throws an error if attempts are locked.
     */
    static startAttempt(studentId, year) {
        if (!studentId || !year) throw new Error('studentId and year are required');

        // 1. Snapshot the Global Settings immediately
        const settings = dbGet('SELECT active_exam_type, exam_duration_min, max_attempts FROM settings WHERE id = 1');
        if (!settings) throw new Error('Settings not found');

        const { active_exam_type, exam_duration_min, max_attempts } = settings;

        // 2. Fetch the specific exam matching the active type and requested year
        const exam = dbGet('SELECT id FROM exams WHERE exam_type = ? AND year = ? AND is_active = 1', [active_exam_type, year]);
        if (!exam) throw new Error(`Exam for ${active_exam_type} ${year} is not available.`);

        // 3. ATTEMPT LOCK: Enforce limits strictly at the time of creation (prevents direct API bypass)
        const attempts = dbGet('SELECT COUNT(*) as count FROM attempts WHERE student_id = ? AND exam_type = ?', [studentId, active_exam_type]);
        if (attempts.count >= max_attempts) {
            throw new Error(`Maximum attempts (${max_attempts}) reached for ${active_exam_type}.`);
        }

        // 4. Create the attempt with SNAPSHOT data
        const { id } = dbRun(
            `INSERT INTO attempts (student_id, exam_id, exam_type, exam_duration_min, selected_subjects, status) 
       VALUES (?, ?, ?, ?, ?, 'in_progress')`,
            [studentId, exam.id, active_exam_type, exam_duration_min, '[]']
        );

        return dbGet('SELECT * FROM attempts WHERE id = ?', [id]);
    }

    // Admin: Get attempts
    static getStudentAttempts(studentId) {
        return dbAll(`
      SELECT a.*, e.exam_type, e.year 
      FROM attempts a
      JOIN exams e ON a.exam_id = e.id
      WHERE a.student_id = ?
      ORDER BY a.started_at DESC`, [studentId]);
    }
}

module.exports = AttemptService;
