const AdminService = require('../services/admin.service');

class AdminController {

    static login(req, res) {
        try {
            const { username, password } = req.body;
            const result = AdminService.login(username, password);
            res.json({ success: true, data: result });
        } catch (err) {
            if (err.message === 'Invalid credentials' || err.message === 'Username and password are required') {
                return res.status(401).json({ success: false, error: err.message });
            }
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getSettings(req, res) {
        try {
            const settings = AdminService.getSettings();
            res.json({ success: true, data: settings });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static updateSettings(req, res) {
        try {
            const updated = AdminService.updateSettings(req.body);
            res.json({ success: true, data: updated });
        } catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }

    static getLogs(req, res) {
        try {
            res.json({ success: true, data: AdminService.getLogs(req.query.limit || 50) });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = AdminController;
