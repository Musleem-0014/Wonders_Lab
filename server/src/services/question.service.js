/**
 * Question Service
 * All question CRUD and bulk CSV upload logic lives here.
 */
const { dbGet, dbAll, dbRun, dbTransaction } = require('../database/helpers');
const { parse } = require('csv-parse/sync');

const VALID_OPTIONS = ['A', 'B', 'C', 'D'];
const VALID_EXAM_TYPES = ['JAMB', 'WAEC', 'NECO'];

class QuestionService {

    // ── List Questions (Filterable) ───────────────────────────────────────────
    static getQuestions({ exam_type, year, subject_id, page = 1, limit = 50 }) {
        let sql = `
      SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
             q.correct_option, q.explanation, q.image_url, q.created_at,
             e.exam_type, e.year, s.name AS subject_name, s.id AS subject_id
      FROM questions q
      JOIN exams    e ON q.exam_id    = e.id
      JOIN subjects s ON q.subject_id = s.id
      WHERE q.is_deleted = 0
    `;
        const params = [];

        if (exam_type) { sql += ' AND e.exam_type = ?'; params.push(exam_type); }
        if (year) { sql += ' AND e.year = ?'; params.push(Number(year)); }
        if (subject_id) { sql += ' AND q.subject_id = ?'; params.push(Number(subject_id)); }

        // Count total for pagination
        const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
        const { total } = dbGet(countSql, params);

        sql += ` ORDER BY e.exam_type, e.year, s.name, q.id`;
        sql += ` LIMIT ? OFFSET ?`;
        params.push(Number(limit), (Number(page) - 1) * Number(limit));

        const data = dbAll(sql, params);

        return { data, total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) };
    }

    // ── Get Single Question ────────────────────────────────────────────────────
    static getQuestionById(id) {
        const q = dbGet(
            `SELECT q.*, e.exam_type, e.year, s.name AS subject_name
       FROM questions q
       JOIN exams e ON q.exam_id = e.id
       JOIN subjects s ON q.subject_id = s.id
       WHERE q.id = ?`,
            [id]
        );
        if (!q) throw new Error('Question not found');
        return q;
    }

    // ── Create Single Question ────────────────────────────────────────────────
    static createQuestion(data) {
        const { exam_id, subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation } = data;

        if (!exam_id || !subject_id || !question_text || !option_a || !option_b || !option_c || !option_d || !correct_option) {
            throw new Error('All fields (exam_id, subject_id, question, options, correct) are required');
        }
        if (!VALID_OPTIONS.includes(correct_option.toUpperCase())) {
            throw new Error('correct_option must be A, B, C, or D');
        }

        // Verify exam/subject link exists
        const link = dbGet('SELECT 1 FROM exam_subjects WHERE exam_id = ? AND subject_id = ?', [exam_id, subject_id]);
        if (!link) throw new Error('Subject is not linked to this exam. Go to Exam Setup first.');

        const { id } = dbRun(
            `INSERT INTO questions (exam_id, subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [exam_id, subject_id, question_text.trim(), option_a, option_b, option_c, option_d, correct_option.toUpperCase(), explanation || null]
        );
        return this.getQuestionById(id);
    }

    // ── Update Question ───────────────────────────────────────────────────────
    static updateQuestion(id, data) {
        const existing = this.getQuestionById(id); // throws if not found
        const { question_text, option_a, option_b, option_c, option_d, correct_option, explanation } = data;

        if (correct_option && !VALID_OPTIONS.includes(correct_option.toUpperCase())) {
            throw new Error('correct_option must be A, B, C, or D');
        }

        dbRun(
            `UPDATE questions SET
        question_text = COALESCE(?, question_text),
        option_a      = COALESCE(?, option_a),
        option_b      = COALESCE(?, option_b),
        option_c      = COALESCE(?, option_c),
        option_d      = COALESCE(?, option_d),
        correct_option= COALESCE(?, correct_option),
        explanation   = COALESCE(?, explanation)
       WHERE id = ?`,
            [
                question_text ?? null, option_a ?? null, option_b ?? null,
                option_c ?? null, option_d ?? null,
                correct_option ? correct_option.toUpperCase() : null,
                explanation ?? null, id
            ]
        );
        return this.getQuestionById(id);
    }

    // ── Delete Question (Soft Delete) ─────────────────────────────────────────
    static deleteQuestion(id) {
        const { changes } = dbRun('UPDATE questions SET is_deleted = 1 WHERE id = ?', [id]);
        if (changes === 0) throw new Error('Question not found');
        return true;
    }

    // ── Bulk CSV Upload ──────────────────────────────────────────────────────
    /**
     * Expected CSV Headers (case-insensitive):
     * exam_type, year, subject_code, category, category_order, group_title, group_order, passage_text, question_order, question, option_a, option_b, option_c, option_d, correct_option, explanation
     */
    static bulkUploadFromCSV(fileBuffer) {
        let records;
        try {
            records = parse(fileBuffer, {
                columns: true,
                skip_empty_lines: true,
                trim: true,
                bom: true // Handle UTF-8 BOM from Excel-generated CSVs
            });
        } catch (err) {
            throw new Error(`CSV parse error: ${err.message}`);
        }

        if (records.length === 0) throw new Error('CSV file is empty');

        const inserted = [];
        const errors = [];
        const ops = [];

        records.forEach((row, i) => {
            const rowNum = i + 2; // +2 accounts for header row + 1-index

            // Normalize keys to lowercase with underscores
            const r = {};
            for (const key of Object.keys(row)) {
                r[key.toLowerCase().replace(/\s+/g, '_')] = (row[key] || '').toString().trim();
            }

            // ── Validate Row ─────────────────────────────────────────────────────
            const required = ['exam_type', 'year', 'subject_code', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_option'];
            const missing = required.filter(f => !r[f]);
            if (missing.length) {
                errors.push({ row: rowNum, error: `Missing fields: ${missing.join(', ')}` });
                return;
            }

            const examType = r.exam_type.toUpperCase();
            if (!VALID_EXAM_TYPES.includes(examType)) {
                errors.push({ row: rowNum, error: `Invalid exam_type "${r.exam_type}". Must be JAMB, WAEC, or NECO` });
                return;
            }

            const correctOpt = r.correct_option.toUpperCase();
            if (!VALID_OPTIONS.includes(correctOpt)) {
                errors.push({ row: rowNum, error: `Invalid correct_option "${r.correct_option}". Must be A, B, C, or D` });
                return;
            }

            const year = Number(r.year);
            if (!year || year < 1990 || year > 2100) {
                errors.push({ row: rowNum, error: `Invalid year "${r.year}"` });
                return;
            }

            // ── Lookup or Auto-Create Exam ────────────────────────────────────────
            let exam = dbGet('SELECT id FROM exams WHERE exam_type = ? AND year = ?', [examType, year]);
            if (!exam) {
                const { id } = dbRun('INSERT OR IGNORE INTO exams (exam_type, year) VALUES (?, ?)', [examType, year]);
                exam = { id };
                if (!exam.id) {
                    exam = dbGet('SELECT id FROM exams WHERE exam_type = ? AND year = ?', [examType, year]);
                }
            }

            // ── Lookup Subject by Code ────────────────────────────────────────────
            const subject = dbGet('SELECT id FROM subjects WHERE code = ?', [r.subject_code.toUpperCase()]);
            if (!subject) {
                errors.push({ row: rowNum, error: `Subject code "${r.subject_code}" not found. Create it first in Exam Setup.` });
                return;
            }

            // ── Validate Passage Category ─────────────────────────────────────────
            if (r.category && r.category.toLowerCase().includes('passage') && !r.passage_text) {
                errors.push({ row: rowNum, error: `Passage category must include passage_text` });
                return;
            }

            // ── Lookup or Create Category ─────────────────────────────────────────
            let categoryId = null;
            const categoryOrder = Number(r.category_order) || 0;
            if (r.category) {
                let cat = dbGet('SELECT id FROM categories WHERE name = ? AND exam_type = ?', [r.category.trim(), examType]);
                if (!cat) {
                    const res = dbRun('INSERT INTO categories (name, exam_type, order_index) VALUES (?, ?, ?)',
                        [r.category.trim(), examType, categoryOrder]);
                    categoryId = res.id;
                } else {
                    categoryId = cat.id;
                    if (categoryOrder > 0) {
                        dbRun('UPDATE categories SET order_index = ? WHERE id = ? AND order_index = 0', [categoryOrder, categoryId]);
                    }
                }
            }

            // ── Lookup or Create Group ────────────────────────────────────────────
            let groupId = null;
            const groupOrder = Number(r.group_order) || 0;
            if (r.group_title) {
                if (!categoryId) {
                    errors.push({ row: rowNum, error: `group_title requires a category` });
                    return;
                }
                let grpc = dbGet('SELECT id FROM question_groups WHERE title = ? AND category_id = ? AND exam_id = ?',
                    [r.group_title.trim(), categoryId, exam.id]);
                if (!grpc) {
                    const res = dbRun('INSERT INTO question_groups (category_id, exam_id, title, passage_text, order_index) VALUES (?, ?, ?, ?, ?)',
                        [categoryId, exam.id, r.group_title.trim(), r.passage_text || null, groupOrder]);
                    groupId = res.id;
                } else {
                    groupId = grpc.id;
                    if (r.passage_text || groupOrder > 0) {
                        dbRun(`UPDATE question_groups SET 
                                passage_text = COALESCE(passage_text, ?), 
                                order_index = CASE WHEN order_index = 0 THEN ? ELSE order_index END 
                               WHERE id = ?`,
                            [r.passage_text || null, groupOrder, groupId]);
                    }
                }
            }

            // ── Ensure Exam-Subject Link Exists ───────────────────────────────────
            dbRun('INSERT OR IGNORE INTO exam_subjects (exam_id, subject_id) VALUES (?, ?)', [exam.id, subject.id]);

            const questionOrder = Number(r.question_order) || 0;
            ops.push({
                sql: `INSERT INTO questions (exam_id, subject_id, category_id, group_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, order_index)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                params: [
                    exam.id, subject.id, categoryId, groupId,
                    r.question, r.option_a, r.option_b, r.option_c, r.option_d,
                    correctOpt, r.explanation || null, questionOrder
                ]
            });

            inserted.push(rowNum);
        });

        // Batch insert all valid rows atomically
        if (ops.length > 0) dbTransaction(ops);

        return {
            inserted: ops.length,
            failed: errors.length,
            errors: errors.slice(0, 20), // Cap returned errors at 20
        };
    }

    // ── Set / Clear Question Image URL ───────────────────────────────────────
    static setQuestionImage(id, imageUrl) {
        const { changes } = dbRun(
            'UPDATE questions SET image_url = ? WHERE id = ? AND is_deleted = 0',
            [imageUrl || null, id]
        );
        if (changes === 0) throw new Error('Question not found');
        return this.getQuestionById(id);
    }

    // ── Summary Stats ───────────────────────────────────────────────────────
    static getStats() {
        return {
            total_questions: dbGet('SELECT COUNT(*) as n FROM questions WHERE is_deleted = 0').n,
            total_exams: dbGet('SELECT COUNT(*) as n FROM exams').n,
            total_subjects: dbGet('SELECT COUNT(*) as n FROM subjects').n,
        };
    }
}

module.exports = QuestionService;
