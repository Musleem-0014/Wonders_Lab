/**
 * Exam Engine Service
 * Handles the complete exam lifecycle:
 *  - Subject validation rules (JAMB vs WAEC/NECO)
 *  - Question retrieval (sanitized — no correct_option leaked, locked by ID snapshot)
 *  - Exam session creation, single-active-attempt lock (resume)
 *  - Answer submission, scoring, and result delivery
 */

const { dbGet, dbAll, dbRun, dbTransaction } = require('../database/helpers');

// ─── Fisher-Yates Shuffle ─────────────────────────────────────────────────────
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/**
 * Shuffles items with the same order_index while preserving the overall order
 * defined by the order_index itself.
 */
function shuffleByOrderIndex(items) {
    if (!items.length) return [];

    // Group by order_index
    const groups = {};
    for (const item of items) {
        const idx = item.order_index || 0;
        if (!groups[idx]) groups[idx] = [];
        groups[idx].push(item);
    }

    // Sort keys (order_indexes)
    const sortedKeys = Object.keys(groups).sort((a, b) => Number(a) - Number(b));

    let result = [];
    for (const key of sortedKeys) {
        // Shuffle within each bucket
        result = result.concat(shuffle(groups[key]));
    }
    return result;
}

class EngineService {

    // ── 1. Subject Validation ──────────────────────────────────────────────────
    static validateSubjects(examType, subjectIds) {
        if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
            throw new Error('No subjects provided');
        }

        const required = examType === 'JAMB' ? 4 : 9;
        if (subjectIds.length !== required) {
            throw new Error(`${examType} requires exactly ${required} subjects`);
        }

        const placeholders = subjectIds.map(() => '?').join(', ');
        const subjects = dbAll(`SELECT id, name, code FROM subjects WHERE id IN (${placeholders})`, subjectIds);

        if (subjects.length !== subjectIds.length) {
            throw new Error('One or more subject IDs are invalid');
        }

        const codes = subjects.map((s) => s.code);
        if (!codes.includes('ENG')) throw new Error('English (ENG) is a compulsory subject');
        if (!codes.includes('MATH') && !codes.includes('MTH')) throw new Error('Mathematics (MTH/MATH) is a compulsory subject');

        return subjects;
    }

    // ── 2. Fetch specific questions by array of IDs ───────────────────────────
    static fetchQuestionsByIds(subjectIds, questionIds) {
        if (!questionIds.length) return [];
        const placeholders = questionIds.map(() => '?').join(', ');

        const questionsList = dbAll(
            `SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
                    q.subject_id, q.category_id, q.group_id,
                    s.name as subject_name,
                    c.name as category_name,
                    g.title as group_title, g.passage_text
             FROM questions q
             JOIN subjects s ON q.subject_id = s.id
             LEFT JOIN categories c ON q.category_id = c.id
             LEFT JOIN question_groups g ON q.group_id = g.id
             WHERE q.id IN (${placeholders})`,
            questionIds
        );

        // Map for fast lookup
        const qMap = {};
        for (const q of questionsList) qMap[q.id] = q;

        // Re-order questionsList to match the questionIds array order EXACTLY
        const orderedQuestions = questionIds.map(id => qMap[id]).filter(Boolean);

        const categories = [];
        let currentCat = null;
        let currentGrp = null;

        for (const q of orderedQuestions) {
            const catName = q.category_name || q.subject_name || 'General';
            const grpId = q.group_id || `none_${q.id}`;
            const passageText = q.passage_text || null;

            // 1. Detect Category Change
            if (!currentCat || currentCat.category !== catName) {
                currentCat = { category: catName, groups: [] };
                categories.push(currentCat);
                currentGrp = null; // reset group on cat change
            }

            // 2. Detect Group Change
            if (!currentGrp || currentGrp.grpId !== grpId) {
                currentGrp = {
                    grpId,
                    passage_text: passageText,
                    questions: []
                };
                currentCat.groups.push(currentGrp);
            }

            const qClean = { ...q };
            delete qClean.category_name;
            delete qClean.group_title;
            delete qClean.passage_text;

            currentGrp.questions.push(qClean);
        }

        return categories;
    }


    // ── 3. Start or Resume Exam Session ───────────────────────────────────────
    static startExam(studentId, year, subjectIds) {
        // 🔥 SENIOR UPGRADE 1: Prevent Multiple Attempts (Resume if exists)
        const existingAttempt = dbGet(
            `SELECT * FROM attempts WHERE student_id = ? AND status = 'in_progress'`,
            [studentId]
        );

        if (existingAttempt) {
            console.log(`[EXAM RESTORE] Restoring attempt ${existingAttempt.id} for student ${studentId}`);
            try {
                const lockedQuestionIds = JSON.parse(existingAttempt.question_ids || '[]');
                const lockedSubjectIds = JSON.parse(existingAttempt.selected_subjects || '[]');

                // Return exactly what they were working on mapped cleanly
                const validatedSubjects = this.validateSubjects(existingAttempt.exam_type, lockedSubjectIds);
                const questions = this.fetchQuestionsByIds(lockedSubjectIds, lockedQuestionIds);

                // Fetch current answers state
                const currentAnswers = dbAll(`SELECT question_id, chosen_option FROM answers WHERE attempt_id = ?`, [existingAttempt.id]);
                const answersMap = {};
                currentAnswers.forEach(a => answersMap[a.question_id] = a.chosen_option);

                // Re-fetch the true year tied to the existing exam
                const examObj = dbGet('SELECT year FROM exams WHERE id = ?', [existingAttempt.exam_id]);
                const realYear = examObj ? examObj.year : Number(year);

                return {
                    attempt_id: existingAttempt.id,
                    exam_id: existingAttempt.exam_id,
                    exam_type: existingAttempt.exam_type,
                    year: realYear,
                    duration_minutes: existingAttempt.exam_duration_min,
                    total_questions: lockedQuestionIds.length,
                    subjects: validatedSubjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
                    questions,
                    started_at: existingAttempt.started_at,
                    saved_answers: answersMap
                };
            } catch (e) {
                console.error("Failed to restore existing attempt payload, auto-resetting corrupt session.", e);
                // If attempt corrupted → reset safely by deleting the bad attempt
                dbRun(`DELETE FROM attempts WHERE id = ?`, [existingAttempt.id]);
                // Allow it to fallthrough. If called from dummy login ping, it will predictably error out to Dashboard.
            }
        }

        // --- NO EXISTING SESSION FOUND => CREATE NEW ONE ---

        const settings = dbGet('SELECT active_exam_type, exam_duration_min, max_attempts FROM settings WHERE id = 1');
        if (!settings) throw new Error('System settings not configured');

        const { active_exam_type, exam_duration_min, max_attempts } = settings;

        // Check Max Attempts
        const attemptCount = dbGet(
            'SELECT COUNT(*) as count FROM attempts WHERE student_id = ? AND exam_type = ?',
            [studentId, active_exam_type]
        );
        if (attemptCount.count >= max_attempts) {
            throw new Error(`Attempt limit reached. Maximum ${max_attempts} attempt(s) allowed for ${active_exam_type}.`);
        }

        const validatedSubjects = this.validateSubjects(active_exam_type, subjectIds);
        const exam = dbGet('SELECT id FROM exams WHERE exam_type = ? AND year = ? AND is_active = 1', [active_exam_type, Number(year)]);
        if (!exam) throw new Error(`${active_exam_type} ${year} exam is not yet available.`);

        // 🔥 SENIOR UPGRADE 2: Lock Question Snapshot immediately (Generate Pool)
        // With Categories and Groups support + stable ordering logic
        let finalQuestionIds = [];
        let finalGroupIds = [];

        for (const subjectId of subjectIds) {
            const subject = dbGet('SELECT name FROM subjects WHERE id = ?', [subjectId]);

            // 1. Fetch Categories for this subject (via linked questions)
            const categories = dbAll(`
                SELECT DISTINCT c.* 
                FROM categories c
                JOIN questions q ON q.category_id = c.id
                WHERE q.exam_id = ? AND q.subject_id = ? AND q.is_deleted = 0
                ORDER BY c.order_index ASC, c.id ASC
            `, [exam.id, subjectId]);

            // Add virtual "Uncategorized" category if there are questions without category
            const hasUncategorized = dbGet(`
                SELECT 1 FROM questions 
                WHERE exam_id = ? AND subject_id = ? AND category_id IS NULL AND is_deleted = 0
            `, [exam.id, subjectId]);

            const allCats = [...categories];
            if (hasUncategorized) {
                allCats.push({ id: null, name: subject.name, order_index: 999 });
            }

            // Shuffle categories that have same order_index
            const processedCats = shuffleByOrderIndex(allCats);

            for (const cat of processedCats) {
                // 2. Fetch Groups in this Category
                const groups = dbAll(`
                    SELECT DISTINCT g.* 
                    FROM question_groups g
                    JOIN questions q ON q.group_id = g.id
                    WHERE q.exam_id = ? AND q.subject_id = ? 
                      AND (q.category_id ${cat.id ? '= ?' : 'IS NULL'})
                      AND q.is_deleted = 0
                    ORDER BY g.order_index ASC, g.id ASC
                `, cat.id ? [exam.id, subjectId, cat.id] : [exam.id, subjectId]);

                // Also "No Group" questions
                const hasNoGroup = dbGet(`
                    SELECT 1 FROM questions 
                    WHERE exam_id = ? AND subject_id = ? 
                      AND (category_id ${cat.id ? '= ?' : 'IS NULL'}) 
                      AND group_id IS NULL AND is_deleted = 0
                `, cat.id ? [exam.id, subjectId, cat.id] : [exam.id, subjectId]);

                const allGroups = [...groups];
                if (hasNoGroup) {
                    allGroups.push({ id: null, title: 'Individual Questions', order_index: 999 });
                }

                const processedGroups = shuffleByOrderIndex(allGroups);

                for (const grp of processedGroups) {
                    if (grp.id) finalGroupIds.push(grp.id);

                    // 3. Fetch Questions in this Group
                    const questionsList = dbAll(`
                        SELECT id, order_index FROM questions 
                        WHERE exam_id = ? AND subject_id = ? 
                          AND (category_id ${cat.id ? '= ?' : 'IS NULL'})
                          AND (group_id ${grp.id ? '= ?' : 'IS NULL'})
                          AND is_deleted = 0
                        ORDER BY order_index ASC, id ASC
                    `, grp.id
                        ? (cat.id ? [exam.id, subjectId, cat.id, grp.id] : [exam.id, subjectId, grp.id])
                        : (cat.id ? [exam.id, subjectId, cat.id] : [exam.id, subjectId])
                    );

                    const processedQuestions = shuffleByOrderIndex(questionsList);
                    finalQuestionIds = finalQuestionIds.concat(processedQuestions.map(q => q.id));
                }
            }
        }

        if (finalQuestionIds.length === 0) {
            throw new Error(`One or more subjects have no questions uploaded.`);
        }

        // Create new snapshot row linking strictly to these exact IDs
        const { id: attemptId } = dbRun(
            `INSERT INTO attempts
          (student_id, exam_id, exam_type, exam_duration_min, selected_subjects, question_ids, group_ids, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'in_progress')`,
            [
                studentId, exam.id, active_exam_type, exam_duration_min,
                JSON.stringify(subjectIds), JSON.stringify(finalQuestionIds),
                JSON.stringify(finalGroupIds),
            ]
        );

        // Provide payload using the ID fetcher
        const questions = this.fetchQuestionsByIds(subjectIds, finalQuestionIds);

        return {
            attempt_id: attemptId,
            exam_type: active_exam_type,
            year: Number(year),
            duration_minutes: exam_duration_min,
            total_questions: finalQuestionIds.length,
            subjects: validatedSubjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
            questions,
        };
    }

    // ── 3b. Save Single Answer (Sync) ─────────────────────────────────────────
    static saveSingleAnswer(attemptId, questionId, chosenOption) {
        // Find if correct for real-time validation (optional)
        const q = dbGet('SELECT correct_option FROM questions WHERE id = ?', [questionId]);
        const isCorrect = q && chosenOption && q.correct_option === chosenOption.toUpperCase() ? 1 : 0;

        dbRun(
            `INSERT OR REPLACE INTO answers (attempt_id, question_id, chosen_option, is_correct)
             VALUES (?, ?, ?, ?)`,
            [attemptId, questionId, chosenOption || null, isCorrect]
        );
    }


    // ── 4. Submit Exam & Score ─────────────────────────────────────────────────
    static submitExam(attemptId, rawAnswers) {
        const attempt = dbGet('SELECT * FROM attempts WHERE id = ?', [attemptId]);
        if (!attempt) throw new Error('Attempt not found');
        if (attempt.status === 'submitted') throw new Error('This exam has already been submitted');

        // 🔥 SENIOR UPGRADE 3: Backend Time Validation
        const startTimeMs = new Date(attempt.started_at).getTime();
        const durationMs = attempt.exam_duration_min * 60000;
        // Provide a 5-minute grace period for network latency / client-side delays
        if (Date.now() > startTimeMs + durationMs + (5 * 60000)) {
            throw new Error('Exam session has completely expired. Submission rejected.');
        }

        // Fetch correct answers
        const questionIds = rawAnswers.map((a) => a.questionId);
        let correctMap = {};
        if (questionIds.length > 0) {
            const placeholders = questionIds.map(() => '?').join(',');
            const correctAnswers = dbAll(
                `SELECT id, correct_option, explanation FROM questions WHERE id IN (${placeholders})`,
                questionIds
            );
            correctAnswers.forEach(q => correctMap[q.id] = q);
        }

        let correctCount = 0;
        const operations = rawAnswers.map(({ questionId, chosenOption }) => {
            const q = correctMap[questionId];
            const isCorrect = q && chosenOption && q.correct_option === chosenOption.toUpperCase() ? 1 : 0;
            if (isCorrect) correctCount++;

            return {
                sql: `INSERT OR REPLACE INTO answers (attempt_id, question_id, chosen_option, is_correct)
              VALUES (?, ?, ?, ?)`,
                params: [attemptId, questionId, chosenOption || null, isCorrect],
            };
        });

        dbTransaction(operations);

        // Since total was saved statically inside `question_ids`, we read it safely
        const lockedIds = JSON.parse(attempt.question_ids || '[]');
        const total = lockedIds.length > 0 ? lockedIds.length : rawAnswers.length;
        const score = total > 0 ? parseFloat(((correctCount / total) * 100).toFixed(2)) : 0;

        dbRun(
            `UPDATE attempts SET
         status = 'submitted',
         score = ?,
         total_questions = ?,
         submitted_at = datetime('now')
       WHERE id = ?`,
            [score, total, attemptId]
        );

        return this.buildResult(attemptId, score, correctCount, total);
    }

    // ── 5. Build Result Payload ────────────────────────────────────────────────
    static buildResult(attemptId, score, correctCount, total) {
        const settings = dbGet('SELECT show_results FROM settings WHERE id = 1');

        if (!settings.show_results) {
            return {
                submitted: true,
                show_results: false,
                message: 'Your exam has been submitted successfully. Results will be announced by your administrator.',
            };
        }

        const breakdown = dbAll(
            `SELECT
         ans.question_id,
         ans.chosen_option,
         ans.is_correct,
         q.question_text,
         q.option_a, q.option_b, q.option_c, q.option_d,
         q.correct_option,
         q.explanation,
         s.name AS subject_name
       FROM answers ans
       JOIN questions q  ON ans.question_id = q.id
       JOIN subjects  s  ON q.subject_id    = s.id
       WHERE ans.attempt_id = ?
       ORDER BY s.name, q.id`,
            [attemptId]
        );

        return {
            submitted: true,
            show_results: true,
            score,
            correct: correctCount,
            total,
            percentage: score,
            breakdown,
        };
    }
}

module.exports = EngineService;
