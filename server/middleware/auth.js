const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const pool = require('../db');

function hashToken(t) {
  return crypto.createHash('sha256').update(t).digest('hex');
}

async function verifyToken(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  let rows;
  try {
    [rows] = await pool.query(
      'SELECT 1 FROM Session WHERE token=? AND sessionExpiresAt>NOW()',
      [hashToken(token)]
    );
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (rows.length === 0) return res.status(401).json({ error: 'Unauthorized' });

  req.user = {
    userID: payload.userID,
    userName: payload.userName,
    role: payload.role,
    profileID: payload.profileID,
  };
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

const requireAdmin = requireRole('admin');

module.exports = { verifyToken, requireRole, requireAdmin, hashToken };
