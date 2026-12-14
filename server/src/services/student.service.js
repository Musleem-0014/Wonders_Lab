const { dbGet, dbAll, dbRun } = require('../database/helpers');
const { randomBytes } = require('crypto');

// ── Access Code Generator ──────────────────────────────────────────────────
function generateAccessCode(prefix = 'CBT') {
    // E.g. CBT-A8K3P2 — readable, uppercase, no ambiguous chars (0/O,1/I)
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return `${prefix}-${code}`;
}

function generateUniqueAccessCode(prefix = 'CBT') {
    let code;
    let exists = true;
    let attempts = 0;
    while (exists && attempts < 20) {
        code = generateAccessCode(prefix);
        const row = dbGet('SELECT id FROM students WHERE access_code = ?', [code]);
        exists = !!row;
        attempts++;
    }
    if (exists) throw new Error('Could not generate a unique access code. Please try again.');
    return code;
}

class StudentService {

    // ── Student Login (Public) ────────────────────────────────────────────────
    static login(accessCode) {
        if (!accessCode) throw new Error('Access code is required');

        const student = dbGet(
            'SELECT id, access_code, full_name, is_active FROM students WHERE access_code = ?',
            [accessCode.trim().toUpperCase()]
        );

        if (!student) throw new Error('Invalid access code');
        if (student.is_active === 0) throw new Error('Account disabled. Contact administrator.');

        const settings = dbGet('SELECT active_exam_type, exam_duration_min, max_attempts FROM settings WHERE id = 1');
        if (!settings) throw new Error('System settings not initialized');

        const attempts = dbGet(
            'SELECT COUNT(*) as count FROM attempts WHERE student_id = ? AND exam_type = ?',
            [student.id, settings.active_exam_type]
        );

        if (attempts.count >= settings.max_attempts) {
            throw new Error(`Maximum attempts (${settings.max_attempts}) reached for ${settings.active_exam_type}`);
        }

        return {
            studentId: student.id,
            full_name: student.full_name,
            access_code: student.access_code,
            examType: settings.active_exam_type,
            duration: settings.exam_duration_min,
            allowedAttempts: settings.max_attempts,
            remainingAttempts: settings.max_attempts - attempts.count
        };
    }

    // ── List All Students (Admin) ─────────────────────────────────────────────
    static getAllStudents() {
        return dbAll(`
      SELECT s.id, s.access_code, s.full_name, s.email, s.phone, s.is_active, s.created_at,
             COUNT(a.id) AS attempt_count
      FROM students s
      LEFT JOIN attempts a ON s.id = a.student_id
      GROUP BY s.id
      ORDER BY s.created_at DESC
    `);
    }

    static getStudentById(id) {
        const student = dbGet('SELECT id, access_code, full_name, email, phone, is_active, created_at FROM students WHERE id = ?', [id]);
        if (!student) throw new Error('Student not found');
        return student;
    }

    // ── Create Student with Auto-Generated Code ──────────────────────────────
    static createStudent(data) {
        const { full_name, email, phone } = data;
        if (!full_name) throw new Error('full_name is required');

        const access_code = generateUniqueAccessCode('CBT');

        const { id } = dbRun(
            'INSERT INTO students (full_name, email, phone, access_code) VALUES (?, ?, ?, ?)',
            [full_name.trim(), email || null, phone || null, access_code]
        );

        return this.getStudentById(id);
    }

    // ── Bulk Create Students ──────────────────────────────────────────────────
    static bulkCreateStudents(names) {
        if (!Array.isArray(names) || names.length === 0) throw new Error('names array is required');

        const created = [];
        for (const full_name of names) {
            if (!full_name?.trim()) continue;
            const access_code = generateUniqueAccessCode('CBT');
            const { id } = dbRun(
                'INSERT INTO students (full_name, access_code) VALUES (?, ?)',
                [full_name.trim(), access_code]
            );
            created.push({ id, full_name: full_name.trim(), access_code });
        }
        return created;
    }

    // ── Update Student ────────────────────────────────────────────────────────
    static updateStudent(id, data) {
        const { full_name, email, phone, is_active } = data;
        dbRun(
            `UPDATE students SET
        full_name = COALESCE(?, full_name),
        email     = COALESCE(?, email),
        phone     = COALESCE(?, phone),
        is_active = COALESCE(?, is_active)
       WHERE id = ?`,
            [full_name ?? null, email ?? null, phone ?? null, is_active ?? null, id]
        );
        return this.getStudentById(id);
    }

    // ── Delete Student ────────────────────────────────────────────────────────
    static deleteStudent(id) {
        const { changes } = dbRun('DELETE FROM students WHERE id = ?', [id]);
        if (changes === 0) throw new Error('Student not found');
        return true;
    }

    // ── Reset Attempts for a Student ──────────────────────────────────────────
    static resetAttempts(studentId) {
        const student = this.getStudentById(studentId); // throws if not found

        // Set all their attempts to submitted / canceled
        const { changes } = dbRun(
            `DELETE FROM attempts WHERE student_id = ? AND status = 'in_progress'`,
            [studentId]
        );

        // Also allow them fresh submitted attempts by deleting their history for active exam
        const settings = dbGet('SELECT active_exam_type FROM settings WHERE id = 1');
        if (settings) {
            dbRun(
                `DELETE FROM attempts WHERE student_id = ? AND exam_type = ?`,
                [studentId, settings.active_exam_type]
            );
        }

        return { student: student.full_name, cleared_exam_type: settings?.active_exam_type || 'all' };
    }
}

module.exports = StudentService;
