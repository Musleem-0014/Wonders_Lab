/**
 * Analytics Routes — All protected (admin only)
 * Mounted at /api/analytics
 */
const express = require('express');
const router = express.Router();
const Analytics = require('../controllers/analytics.controller');
const { verifyAdmin } = require('../middlewares/auth.middleware');

router.use(verifyAdmin);

// KPI cards
router.get('/overview', Analytics.getOverview);
// Paginated student results
router.get('/results', Analytics.getResults);
// Per-question difficulty stats
router.get('/questions', Analytics.getQuestionAnalytics);
// Subject leaderboard
router.get('/subjects', Analytics.getSubjectPerformance);
// Score bucket histogram data
router.get('/distribution', Analytics.getScoreDistribution);
// Admin activity log
router.get('/logs', Analytics.getAdminLogs);
// Individual student report
router.get('/student/:id', Analytics.getStudentReport);
// CSV export (streams as file download)
router.get('/export', Analytics.exportCSV);

module.exports = router;
