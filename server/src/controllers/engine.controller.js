const EngineService = require('../services/engine.service');

class EngineController {

    // POST /api/exam/start
    static startExam(req, res) {
        try {
            const { student_id, year, subject_ids } = req.body;

            if (!student_id || !year || !subject_ids) {
                return res.status(400).json({ success: false, error: 'student_id, year, and subject_ids are required' });
            }

            const examSession = EngineService.startExam(student_id, year, subject_ids);
            res.status(201).json({ success: true, data: examSession });
        } catch (err) {
            const status = err.message.includes('Attempt limit') ? 403
                : err.message.includes('not found') || err.message.includes('invalid') ? 400
                    : 500;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    // POST /api/exam/save-answer
    static saveAnswer(req, res) {
        try {
            const { attempt_id, question_id, chosen_option } = req.body;
            if (!attempt_id || !question_id) {
                return res.status(400).json({ success: false, error: 'attempt_id and question_id are required' });
            }

            EngineService.saveSingleAnswer(attempt_id, question_id, chosen_option);
            res.json({ success: true, message: 'Answer saved' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    // POST /api/exam/submit
    static submitExam(req, res) {
        try {
            const { attempt_id, answers } = req.body;

            if (!attempt_id || !Array.isArray(answers)) {
                return res.status(400).json({ success: false, error: 'attempt_id and answers array are required' });
            }

            const result = EngineService.submitExam(attempt_id, answers);
            res.json({ success: true, data: result });
        } catch (err) {
            const status = err.message.includes('already been submitted') ? 409 : 500;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    // GET /api/exam/questions
    static getQuestions(req, res) {
        try {
            const { attempt_id } = req.query;
            if (!attempt_id) return res.status(400).json({ success: false, error: 'attempt_id is required' });

            const { dbGet = require('../database/helpers').dbGet } = require('../database/helpers');
            const attempt = dbGet('SELECT selected_subjects, question_ids FROM attempts WHERE id = ?', [attempt_id]);
            if (!attempt) return res.status(404).json({ success: false, error: 'Attempt not found' });

            const subjectIds = JSON.parse(attempt.selected_subjects || '[]');
            const questionIds = JSON.parse(attempt.question_ids || '[]');

            const payload = EngineService.fetchQuestionsByIds(subjectIds, questionIds);
            res.json(payload); // API expects the array itself or {success:true}? They specified array: [ { category... } ]
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    // GET /api/exam/subjects?exam_type=JAMB&year=2023
    static getAvailableSubjects(req, res) {
        try {
            const { dbGet, dbAll } = require('../database/helpers');
            const { exam_type, year } = req.query;

            if (!exam_type || !year) {
                return res.status(400).json({ success: false, error: 'exam_type and year are required' });
            }

            const exam = dbGet(
                'SELECT id FROM exams WHERE exam_type = ? AND year = ? AND is_active = 1',
                [exam_type, Number(year)]
            );
            if (!exam) return res.status(404).json({ success: false, error: 'Exam not found' });

            const subjects = dbAll(
                `SELECT s.id, s.name, s.code
         FROM subjects s
         JOIN exam_subjects es ON s.id = es.subject_id
         WHERE es.exam_id = ?
         ORDER BY s.name`,
                [exam.id]
            );

            // Flag compulsory subjects
            const enriched = subjects.map((s) => ({
                ...s,
                compulsory: ['ENG', 'MTH', 'MATH'].includes(s.code),
            }));

            res.json({ success: true, data: enriched });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = EngineController;
