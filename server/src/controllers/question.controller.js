const QuestionService = require('../services/question.service');
const LogService = require('../services/log.service');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = path.join(__dirname, '../../public/question-images');

class QuestionController {

    static list(req, res) {
        try {
            const result = QuestionService.getQuestions(req.query);
            res.json({ success: true, ...result });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getById(req, res) {
        try {
            res.json({ success: true, data: QuestionService.getQuestionById(req.params.id) });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }

    static create(req, res) {
        try {
            const q = QuestionService.createQuestion(req.body);
            LogService.logAction(req.admin.username, 'CREATED_QUESTION', `Exam ID: ${q.exam_id}, Subject: ${q.subject_name}`, q.id);
            res.status(201).json({ success: true, data: q });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }

    static update(req, res) {
        try {
            const q = QuestionService.updateQuestion(req.params.id, req.body);
            LogService.logAction(req.admin.username, 'UPDATED_QUESTION', `Question ID: ${q.id}`, q.id);
            res.json({ success: true, data: q });
        } catch (err) {
            const status = err.message.includes('not found') ? 404 : 400;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    static delete(req, res) {
        try {
            QuestionService.deleteQuestion(req.params.id);
            LogService.logAction(req.admin.username, 'DELETED_QUESTION', `Question ID: ${req.params.id}`, req.params.id);
            res.json({ success: true, message: 'Question deleted' });
        } catch (err) {
            res.status(404).json({ success: false, error: err.message });
        }
    }

    static bulkUpload(req, res) {
        try {
            if (!req.file) {
                return res.status(400).json({ success: false, error: 'No CSV file uploaded' });
            }
            const result = QuestionService.bulkUploadFromCSV(req.file.buffer);
            LogService.logAction(
                req.admin.username,
                'BULK_CSV_UPLOAD',
                `Uploaded ${req.file.originalname} — Inserted: ${result.inserted}`
            );
            res.json({ success: true, data: result });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }

    static getStats(req, res) {
        try {
            res.json({ success: true, data: QuestionService.getStats() });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    // ── Upload image for a question ──────────────────────────────────────────
    static uploadImage(req, res) {
        try {
            if (!req.file) {
                return res.status(400).json({ success: false, error: 'No image file uploaded' });
            }

            const questionId = req.params.id;
            const question = QuestionService.getQuestionById(questionId); // throws if not found

            // Delete old image if it exists
            if (question.image_url) {
                const oldFileName = path.basename(question.image_url);
                const oldPath = path.join(UPLOAD_DIR, oldFileName);
                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
            }

            // The URL path served statically
            const imageUrl = `/question-images/${req.file.filename}`;

            // Store image_url in the DB
            QuestionService.setQuestionImage(questionId, imageUrl);

            LogService.logAction(
                req.admin.username,
                'UPLOADED_QUESTION_IMAGE',
                `Question ID: ${questionId}, File: ${req.file.filename}`,
                questionId
            );

            res.json({ success: true, data: { image_url: imageUrl } });
        } catch (err) {
            // Clean up uploaded file on error
            if (req.file) {
                const filePath = path.join(UPLOAD_DIR, req.file.filename);
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            }
            const status = err.message.includes('not found') ? 404 : 400;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    // ── Delete/Clear image from a question ───────────────────────────────────
    static deleteImage(req, res) {
        try {
            const questionId = req.params.id;
            const question = QuestionService.getQuestionById(questionId);

            if (question.image_url) {
                const oldFileName = path.basename(question.image_url);
                const oldPath = path.join(UPLOAD_DIR, oldFileName);
                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
                QuestionService.setQuestionImage(questionId, null);
            }

            LogService.logAction(req.admin.username, 'DELETED_QUESTION_IMAGE', `Question ID: ${questionId}`, questionId);
            res.json({ success: true, message: 'Image removed' });
        } catch (err) {
            const status = err.message.includes('not found') ? 404 : 400;
            res.status(status).json({ success: false, error: err.message });
        }
    }
}

module.exports = QuestionController;
