/**
 * Multer upload middleware for CSV file ingestion.
 * Uses memory storage only — no temp files on disk.
 */
const multer = require('multer');

const storage = multer.memoryStorage();

const csvFilter = (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.toLowerCase().endsWith('.csv')) {
        cb(null, true);
    } else {
        cb(new Error('Only .csv files are accepted'), false);
    }
};

const upload = multer({
    storage,
    fileFilter: csvFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});

module.exports = upload;
