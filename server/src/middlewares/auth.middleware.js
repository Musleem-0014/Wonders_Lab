const jwt = require('jsonwebtoken');

/**
 * Middleware to protect admin routes using JWT.
 * Validates the Authorization header "Bearer <token>".
 */
const verifyAdmin = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_offline_cbt_key');
        req.admin = decoded; // Attach admin payload to request
        next();
    } catch (err) {
        return res.status(403).json({ success: false, error: 'Forbidden: Invalid or expired token' });
    }
};

module.exports = { verifyAdmin };
