/**
 * Admin Routes
 * Handles admin login and global settings management.
 */
const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/admin.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');

// POST /api/admin/login — Authenticate admin
router.post('/login', AdminController.login);

// GET /api/admin/settings — Fetch current global settings
router.get('/settings', AdminController.getSettings);

// PUT /api/admin/settings — Update global settings (Protected)
router.put('/settings', verifyAdmin, AdminController.updateSettings);

// GET /api/admin/logs — Admin Activity Logs (Protected)
router.get('/logs', verifyAdmin, AdminController.getLogs);

module.exports = router;
