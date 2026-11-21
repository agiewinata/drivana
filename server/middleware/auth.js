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
    adminID: payload.adminID,
    renterID: payload.renterID,
    renteeID: payload.renteeID,
  };
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (
      !roles.includes(req.user.role) &&
      !(req.user.role === 'both' && (roles.includes('renter') || roles.includes('rentee')))
    ) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

const requireAdmin = requireRole('admin');

async function hasVerifiedId(user) {
  const [rows] = await pool.query(
    "SELECT 1 FROM `Document` WHERE (renteeID=? OR renterID=?) AND documentType IN ('KTP','SIM') AND documentVerificationStatus='Verified' LIMIT 1",
    [user.renteeID, user.renterID]
  );
  return rows.length > 0;
}

async function requireVerifiedId(req, res, next) {
  if (!(await hasVerifiedId(req.user))) {
    return res.status(403).json({ error: 'Upload an identity document (KTP or SIM) and wait for verification first' });
  }
  next();
}

module.exports = { verifyToken, requireRole, requireAdmin, hashToken, hasVerifiedId, requireVerifiedId };
