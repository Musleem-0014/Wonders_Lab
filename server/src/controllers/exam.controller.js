const ExamService = require('../services/exam.service');

class ExamController {

    static getAvailableYears(req, res) {
        try {
            const data = ExamService.getAvailableYears();
            res.json({ success: true, data });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getSubjects(req, res) {
        try {
            const subjects = ExamService.getAllSubjects();
            res.json({ success: true, data: subjects });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static createSubject(req, res) {
        try {
            const subject = ExamService.createSubject(req.body);
            res.status(201).json({ success: true, data: subject });
        } catch (err) {
            if (err.message.includes('UNIQUE')) {
                return res.status(409).json({ success: false, error: 'Subject name or code already exists' });
            }
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getExams(req, res) {
        try {
            const exams = ExamService.getAllExams(req.query.exam_type);
            res.json({ success: true, data: exams });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getExamById(req, res) {
        try {
            const exam = ExamService.getExamById(req.params.id);
            res.json({ success: true, data: exam });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }

    static createExam(req, res) {
        try {
            const exam = ExamService.createExam(req.body);
            res.status(201).json({ success: true, data: exam });
        } catch (err) {
            if (err.message.includes('UNIQUE')) {
                return res.status(409).json({ success: false, error: 'An exam with this type and year already exists' });
            }
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static linkSubject(req, res) {
        try {
            ExamService.linkSubjectToExam(req.params.id, req.body.subject_id);
            res.json({ success: true, message: 'Subject linked to exam' });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = ExamController;
