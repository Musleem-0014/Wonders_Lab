/**
 * CBTPro - Main Server Entry Point
 * Express server that handles all API requests for the CBT system.
 * Students connect from the LAN via browser using the server's local IP.
 */

// Load environment variables first
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const morgan = require('morgan'); // Logger for HTTP requests

// Import route modules
const adminRoutes = require('./routes/admin.routes');
const studentRoutes = require('./routes/student.routes');
const examRoutes = require('./routes/exam.routes');
const questionRoutes = require('./routes/question.routes');
const attemptRoutes = require('./routes/attempt.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const engineRoutes = require('./routes/engine.routes');
const violationRoutes = require('./routes/violation.routes');

// Initialize database (creates tables if they don't exist)
require('./database/init');

const app = express();

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors()); // Allow all LAN origins
app.use(express.json({ limit: '10mb' })); // Limit increased for bulk JSON uploads
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev')); // Dev logging for detailed console output

// ─── Static Files ─────────────────────────────────────────────────────────────
// Serve question images so they can be fetched from frontend
const publicPath = path.join(__dirname, '../public');
app.use(express.static(publicPath));

// ─── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/admin', adminRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/exam', engineRoutes);      // Exam Engine
app.use('/api/violations', violationRoutes); // Anti-cheat logging

// ─── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'CBTPro server is running', timestamp: new Date().toISOString() });
});

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.status(404).json({ error: 'Route not found' });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err.stack);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Something went wrong',
  });
});

// ─── Start Server & Background Services ──────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0'; // Bound to all interfaces for LAN Access

// Start Auto Backups (every 60 minutes)
const BackupService = require('./services/backup.service');
const backupInterval = Number(process.env.BACKUP_INTERVAL_MINUTES) || 60;
BackupService.startAutoBackup(backupInterval);

app.listen(PORT, HOST, () => {
  console.log(`\n✅ CBTPro Server running at http://${HOST}:${PORT}`);
  console.log(`🌐 LAN access: http://<YOUR_LOCAL_IP>:${PORT}`);
  console.log(`📘 API Health: http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
