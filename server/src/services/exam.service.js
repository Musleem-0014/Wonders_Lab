const { dbGet, dbAll, dbRun, dbTransaction } = require('../database/helpers');

class ExamService {
    /**
     * Fetch distinct years available for the currently active exam type.
     * Useful for the Student Dashboard.
     */
    static getAvailableYears() {
        const settings = dbGet('SELECT active_exam_type FROM settings WHERE id = 1');
        if (!settings) throw new Error('System settings not initialized');

        const exams = dbAll(
            'SELECT DISTINCT year FROM exams WHERE exam_type = ? AND is_active = 1 ORDER BY year DESC',
            [settings.active_exam_type]
        );

        return {
            active_exam_type: settings.active_exam_type,
            years: exams.map((e) => e.year)
        };
    }

    // --- Admin Methods below ---
    static getAllSubjects() {
        return dbAll('SELECT * FROM subjects ORDER BY name');
    }

    static createSubject(data) {
        const { name, code } = data;
        if (!name || !code) throw new Error('name and code are required');
        const { id } = dbRun(
            'INSERT INTO subjects (name, code) VALUES (?, ?)',
            [name.trim(), code.trim().toUpperCase()]
        );
        return dbGet('SELECT * FROM subjects WHERE id = ?', [id]);
    }

    static getAllExams(examType) {
        let sql = `
      SELECT e.*, COUNT(es.subject_id) as subject_count
      FROM exams e
      LEFT JOIN exam_subjects es ON e.id = es.exam_id
      WHERE 1=1
    `;
        const params = [];
        if (examType) { sql += ' AND e.exam_type = ?'; params.push(examType); }
        sql += ' GROUP BY e.id ORDER BY e.exam_type, e.year DESC';
        return dbAll(sql, params);
    }

    static getExamById(id) {
        const exam = dbGet('SELECT * FROM exams WHERE id = ?', [id]);
        if (!exam) throw new Error('Exam not found');
        const subjects = dbAll(
            `SELECT s.* FROM subjects s
       JOIN exam_subjects es ON s.id = es.subject_id
       WHERE es.exam_id = ? ORDER BY s.name`,
            [id]
        );
        return { ...exam, subjects };
    }

    static createExam(data) {
        const { exam_type, year, title } = data;
        if (!exam_type || !year) throw new Error('exam_type and year are required');

        // Convert array of string years into proper numeric values
        const numYear = Number(year);

        const { id } = dbRun(
            'INSERT INTO exams (exam_type, year, title) VALUES (?, ?, ?)',
            [exam_type, numYear, title || null]
        );
        return dbGet('SELECT * FROM exams WHERE id = ?', [id]);
    }

    static linkSubjectToExam(examId, subjectId) {
        if (!subjectId) throw new Error('subject_id is required');
        dbRun(
            'INSERT OR IGNORE INTO exam_subjects (exam_id, subject_id) VALUES (?, ?)',
            [examId, subjectId]
        );
        return true;
    }
}

module.exports = ExamService;
