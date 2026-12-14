const AnalyticsService = require('../services/analytics.service');

class AnalyticsController {

    static getOverview(req, res) {
        try {
            res.json({ success: true, data: AnalyticsService.getOverview() });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getResults(req, res) {
        try {
            const result = AnalyticsService.getResults(req.query);
            res.json({ success: true, ...result });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getQuestionAnalytics(req, res) {
        try {
            res.json({ success: true, data: AnalyticsService.getQuestionAnalytics(req.query) });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getSubjectPerformance(req, res) {
        try {
            res.json({ success: true, data: AnalyticsService.getSubjectPerformance(req.query) });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getStudentReport(req, res) {
        try {
            res.json({ success: true, data: AnalyticsService.getStudentReport(req.params.id) });
        } catch (err) {
            const status = err.message.includes('not found') ? 404 : 500;
            res.status(status).json({ success: false, error: err.message });
        }
    }

    static exportCSV(req, res) {
        try {
            const csv = AnalyticsService.exportResultsCSV(req.query);
            const filename = `cbtpro_results_${Date.now()}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.send(csv);
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getScoreDistribution(req, res) {
        try {
            res.json({ success: true, data: AnalyticsService.getScoreDistribution() });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }

    static getAdminLogs(req, res) {
        try {
            const AdminService = require('../services/admin.service');
            res.json({ success: true, data: AdminService.getLogs(req.query.limit || 50) });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}

module.exports = AnalyticsController;
