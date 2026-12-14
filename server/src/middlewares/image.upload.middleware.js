/**
 * Image Upload Middleware
 * Handles image uploads for question diagrams (PNG/JPG/GIF/WebP).
 * Uses disk storage — saved to /public/question-images/
 */
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure the upload directory exists
const UPLOAD_DIR = path.join(__dirname, '../../public/question-images');
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        // Unique filename: timestamp + random + original extension
        const ext = path.extname(file.originalname).toLowerCase();
        const uniqueName = `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
        cb(null, uniqueName);
    }
});

const imageFilter = (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed'), false);
    }
};

const imageUpload = multer({
    storage,
    fileFilter: imageFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

module.exports = imageUpload;
