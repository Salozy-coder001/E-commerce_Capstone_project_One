const jwt = require('jsonwebtoken');
const pool = require('../config/db');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_secret_change_in_env';
}

async function loadUserFromToken(token) {
  const decoded = jwt.verify(token, getJwtSecret());
  const [rows] = await pool.query(
    'SELECT id, full_name, email, role, store_name, store_description, created_at FROM users WHERE id = ?',
    [decoded.id]
  );
  return rows[0] || null;
}

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }

  try {
    const user = await loadUserFromToken(token);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return next();

  try {
    const user = await loadUserFromToken(token);
    if (user) req.user = user;
  } catch {
    // Guest fallback when token is invalid
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
}

function requireSellerOrAdmin(req, res, next) {
  if (!req.user || !['admin', 'vendor'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Vendor or Admin access required.' });
  }
  next();
}

module.exports = {
  authenticate,
  optionalAuth,
  requireAdmin,
  requireSellerOrAdmin,
  getJwtSecret,
};
