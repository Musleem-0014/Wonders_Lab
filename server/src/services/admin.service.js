const { dbGet, dbRun } = require('../database/helpers');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

class AdminService {
    static login(username, password) {
        if (!username || !password) {
            throw new Error('Username and password are required');
        }

        const admin = dbGet('SELECT * FROM admins WHERE username = ?', [username.trim()]);
        if (!admin) {
            throw new Error('Invalid credentials');
        }

        const isValid = bcrypt.compareSync(password, admin.password_hash);
        if (!isValid) {
            throw new Error('Invalid credentials');
        }

        // Generate token with 4h expiration (Senior review feedback)
        const token = jwt.sign(
            { id: admin.id, username: admin.username },
            process.env.JWT_SECRET || 'super_secret_offline_cbt_key',
            { expiresIn: '4h' }
        );

        return { token, admin: { id: admin.id, username: admin.username } };
    }

    static getSettings() {
        return dbGet('SELECT * FROM settings WHERE id = 1');
    }

    static updateSettings(payload) {
        const { active_exam_type, show_results, exam_duration_min, max_attempts } = payload;

        dbRun(
            `UPDATE settings SET
        active_exam_type  = COALESCE(?, active_exam_type),
        show_results      = COALESCE(?, show_results),
        exam_duration_min = COALESCE(?, exam_duration_min),
        max_attempts      = COALESCE(?, max_attempts),
        updated_at        = datetime('now')
       WHERE id = 1`,
            [
                active_exam_type ?? null,
                show_results ?? null,
                exam_duration_min ?? null,
                max_attempts ?? null,
            ]
        );

        return this.getSettings();
    }

    static getLogs(limit = 50) {
        return dbAll('SELECT * FROM admin_logs ORDER BY created_at DESC LIMIT ?', [limit]);
    }
}

module.exports = AdminService;
