/**
 * Analytics Service
 * All queries are read-only and use efficient indexed joins.
 * No business logic — pure reporting layer.
 */

const { dbGet, dbAll } = require('../database/helpers');

const PASS_THRESHOLD = 50; // % considered a pass

class AnalyticsService {

    // ── 1. Overview KPIs ─────────────────────────────────────────────────────────
    static getOverview() {
        const students = dbGet('SELECT COUNT(*) AS n FROM students WHERE is_active = 1');
        const attempts = dbGet(`SELECT COUNT(*) AS n FROM attempts WHERE status = 'submitted'`);
        const scoreStats = dbGet(`
      SELECT
        ROUND(AVG(score), 2)                                          AS avg_score,
        ROUND(100.0 * SUM(CASE WHEN score >= ? THEN 1 ELSE 0 END)
              / NULLIF(COUNT(*), 0), 2)                               AS pass_rate
      FROM attempts
      WHERE status = 'submitted'
    `, [PASS_THRESHOLD]);

        const topSubject = dbGet(`
      SELECT s.name, ROUND(AVG(a.is_correct) * 100, 1) AS avg_score
      FROM answers  a
      JOIN questions q ON a.question_id = q.id
      JOIN subjects  s ON q.subject_id  = s.id
      GROUP BY s.id
      ORDER BY avg_score DESC
      LIMIT 1
    `);

        const weakSubject = dbGet(`
      SELECT s.name, ROUND(AVG(a.is_correct) * 100, 1) AS avg_score
      FROM answers  a
      JOIN questions q ON a.question_id = q.id
      JOIN subjects  s ON q.subject_id  = s.id
      GROUP BY s.id
      ORDER BY avg_score ASC
      LIMIT 1
    `);

        return {
            total_students: students.n,
            total_attempts: attempts.n,
            average_score: scoreStats.avg_score ?? 0,
            pass_rate: scoreStats.pass_rate ?? 0,
            top_subject: topSubject || null,
            weak_subject: weakSubject || null,
        };
    }

    // ── 2. Results Table (Paginated + Filterable) ──────────────────────────────
    static getResults({ exam_type, year, page = 1, limit = 25 }) {
        let where = `WHERE at.status = 'submitted'`;
        const params = [];

        if (exam_type) { where += ' AND at.exam_type = ?'; params.push(exam_type); }
        if (year) { where += ' AND e.year = ?'; params.push(Number(year)); }

        const total = dbGet(`
      SELECT COUNT(DISTINCT at.id) AS n
      FROM attempts at
      JOIN exams    e  ON at.exam_id    = e.id
      ${where}
    `, params).n;

        const offset = (Number(page) - 1) * Number(limit);

        const rows = dbAll(`
      SELECT
        at.id             AS attempt_id,
        s.id              AS student_id,
        s.full_name,
        s.access_code,
        at.exam_type,
        e.year,
        at.score,
        at.total_questions,
        at.exam_duration_min,
        at.started_at,
        at.submitted_at,
        (SELECT COUNT(*) FROM attempts
          WHERE student_id = s.id AND status = 'submitted') AS total_attempts
      FROM attempts at
      JOIN students s ON at.student_id = s.id
      JOIN exams    e ON at.exam_id    = e.id
      ${where}
      ORDER BY at.submitted_at DESC
      LIMIT ? OFFSET ?
    `, [...params, Number(limit), offset]);

        return {
            data: rows,
            total,
            page: Number(page),
            limit: Number(limit),
            pages: Math.ceil(total / limit),
        };
    }

    // ── 3. Question-Level Analytics ────────────────────────────────────────────
    static getQuestionAnalytics({ exam_type, subject_id, limit = 50 }) {
        let where = 'WHERE q.is_deleted = 0';
        const params = [];

        if (exam_type) { where += ' AND e.exam_type = ?'; params.push(exam_type); }
        if (subject_id) { where += ' AND q.subject_id = ?'; params.push(Number(subject_id)); }

        const rows = dbAll(`
      SELECT
        q.id,
        q.question_text                                                   AS question,
        s.name                                                            AS subject_name,
        e.exam_type,
        e.year,
        COUNT(a.id)                                                       AS total_attempts,
        SUM(a.is_correct)                                                 AS correct_count,
        COUNT(a.id) - SUM(a.is_correct)                                   AS wrong_count,
        ROUND(100.0 * SUM(a.is_correct) / NULLIF(COUNT(a.id), 0), 1)     AS success_rate,
        -- Most common wrong answer
        (SELECT ans2.chosen_option
         FROM answers ans2
         WHERE ans2.question_id = q.id AND ans2.is_correct = 0
         GROUP BY ans2.chosen_option
         ORDER BY COUNT(*) DESC
         LIMIT 1)                                                          AS common_wrong_option
      FROM questions q
      JOIN exams    e ON q.exam_id    = e.id
      JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN answers a ON a.question_id = q.id
      ${where}
      GROUP BY q.id
      HAVING total_attempts > 0
      ORDER BY success_rate ASC
      LIMIT ?
    `, [...params, Number(limit)]);

        return rows;
    }

    // ── 4. Subject Performance ──────────────────────────────────────────────────
    static getSubjectPerformance({ exam_type } = {}) {
        let where = '';
        const params = [];

        if (exam_type) { where = 'WHERE e.exam_type = ?'; params.push(exam_type); }

        return dbAll(`
      SELECT
        s.id                                                          AS subject_id,
        s.name                                                        AS subject_name,
        s.code                                                        AS subject_code,
        COUNT(DISTINCT a.attempt_id)                                  AS total_attempts,
        COUNT(a.id)                                                   AS questions_answered,
        SUM(a.is_correct)                                             AS correct_answers,
        ROUND(100.0 * SUM(a.is_correct) / NULLIF(COUNT(a.id), 0), 1) AS avg_score
      FROM subjects  s
      JOIN questions q  ON q.subject_id = s.id
      JOIN exams     e  ON q.exam_id    = e.id
      JOIN answers   a  ON a.question_id = q.id
      ${where}
      GROUP BY s.id
      ORDER BY avg_score DESC
    `, params);
    }

    // ── 5. Student Detail Report ───────────────────────────────────────────────
    static getStudentReport(studentId) {
        const student = dbGet(
            'SELECT id, full_name, access_code, email, phone, created_at FROM students WHERE id = ?',
            [studentId]
        );
        if (!student) throw new Error('Student not found');

        // All attempts with scores
        const attempts = dbAll(`
      SELECT
        at.id, at.exam_type, e.year, at.score,
        at.total_questions, at.started_at, at.submitted_at,
        at.exam_duration_min
      FROM attempts at
      JOIN exams e ON at.exam_id = e.id
      WHERE at.student_id = ? AND at.status = 'submitted'
      ORDER BY at.submitted_at DESC
    `, [studentId]);

        // Subject breakdown across all their attempts
        const subjectBreakdown = dbAll(`
      SELECT
        s.name                                                          AS subject_name,
        s.code                                                          AS subject_code,
        COUNT(a.id)                                                     AS answered,
        SUM(a.is_correct)                                               AS correct,
        ROUND(100.0 * SUM(a.is_correct) / NULLIF(COUNT(a.id), 0), 1)  AS score_pct
      FROM answers   a
      JOIN questions q ON a.question_id = q.id
      JOIN subjects  s ON q.subject_id  = s.id
      JOIN attempts  at ON a.attempt_id = at.id
      WHERE at.student_id = ?
      GROUP BY s.id
      ORDER BY score_pct ASC
    `, [studentId]);

        const totalScore = attempts.reduce((sum, a) => sum + (a.score || 0), 0);
        const avgScore = attempts.length > 0 ? (totalScore / attempts.length).toFixed(2) : 0;
        const weakSubjects = subjectBreakdown.filter(s => s.score_pct < PASS_THRESHOLD);
        const passed = attempts.filter(a => a.score >= PASS_THRESHOLD).length;

        return {
            student,
            summary: {
                total_attempts: attempts.length,
                avg_score: Number(avgScore),
                pass_count: passed,
                fail_count: attempts.length - passed,
            },
            attempts,
            subject_breakdown: subjectBreakdown,
            weak_subjects: weakSubjects,
        };
    }

    // ── 6. CSV Export ──────────────────────────────────────────────────────────
    static exportResultsCSV({ exam_type, year } = {}) {
        let where = `WHERE at.status = 'submitted'`;
        const params = [];

        if (exam_type) { where += ' AND at.exam_type = ?'; params.push(exam_type); }
        if (year) { where += ' AND e.year = ?'; params.push(Number(year)); }

        const rows = dbAll(`
      SELECT
        s.full_name,
        s.access_code,
        at.exam_type,
        e.year,
        at.score,
        at.total_questions,
        at.started_at,
        at.submitted_at
      FROM attempts at
      JOIN students s ON at.student_id = s.id
      JOIN exams    e ON at.exam_id    = e.id
      ${where}
      ORDER BY at.submitted_at DESC
    `, params);

        const headers = ['Full Name', 'Access Code', 'Exam Type', 'Year', 'Score (%)', 'Total Questions', 'Started At', 'Submitted At'];
        const lines = rows.map(r => [
            `"${r.full_name}"`,
            r.access_code,
            r.exam_type,
            r.year,
            r.score?.toFixed(2) ?? '0',
            r.total_questions,
            r.started_at,
            r.submitted_at,
        ].join(','));

        return [headers.join(','), ...lines].join('\n');
    }

    // ── 7. Score Distribution (for histogram chart) ────────────────────────────
    static getScoreDistribution() {
        return dbAll(`
      SELECT
        CASE
          WHEN score < 20            THEN '0-19'
          WHEN score < 40            THEN '20-39'
          WHEN score < 60            THEN '40-59'
          WHEN score < 80            THEN '60-79'
          ELSE                            '80-100'
        END AS range,
        COUNT(*) AS count
      FROM attempts
      WHERE status = 'submitted'
      GROUP BY range
      ORDER BY MIN(score)
    `);
    }
}

module.exports = AnalyticsService;
