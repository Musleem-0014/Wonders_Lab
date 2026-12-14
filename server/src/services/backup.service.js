const fs = require('fs');
const path = require('path');

class BackupService {
    /**
     * Starts an automated backup of the SQLite database file at set intervals.
     * @param {number} intervalMinutes - How often to backup (default: 30 minutes)
     */
    static startAutoBackup(intervalMinutes = 30) {
        const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/cbtpro.db');
        const backupDir = path.join(path.dirname(dbPath), 'backups');

        // Ensure backup directory exists
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        console.log(`🛡️ Auto-backup initialized (Every ${intervalMinutes} minutes)`);

        setInterval(() => {
            try {
                if (!fs.existsSync(dbPath)) return; // Nothing to backup

                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const backupPath = path.join(backupDir, `cbtpro_backup_${timestamp}.db`);

                fs.copyFileSync(dbPath, backupPath);
                console.log(`[BACKUP SUCCESS] Database snapshot cloned to ${backupPath}`);

                // Optional: Implement backup rotation here (e.g. keep only last 10 backups) to save disk space
            } catch (err) {
                console.error(`[BACKUP ERROR] Failed to copy database snapshot:`, err.message);
            }
        }, intervalMinutes * 60 * 1000); // Minutes to Ms
    }
}

module.exports = BackupService;
