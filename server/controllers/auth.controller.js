const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { hashToken, hasVerifiedId } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+]{8,20}$/;

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 86400000,
};

async function register(req, res) {
  let { name, email, password, role, phone, address } = req.body;

  name = (name || '').trim();
  if (!name || name.length > 100) return res.status(400).json({ error: 'Invalid name' });

  email = (email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 255) return res.status(400).json({ error: 'Invalid email' });

  if (!password || password.length < 8 || password.length > 72)
    return res.status(400).json({ error: 'Invalid password' });

  if (!['renter', 'rentee', 'both'].includes(role))
    return res.status(400).json({ error: 'Invalid role' });

  if (phone) {
    if (!PHONE_RE.test(phone)) return res.status(400).json({ error: 'Invalid phone' });
  }
  if (address && address.length > 255) return res.status(400).json({ error: 'Invalid address' });

  const hash = await bcrypt.hash(password, 10);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [userResult] = await conn.query(
      'INSERT INTO `User` (userName, userEmail) VALUES (?, ?)',
      [name, email]
    );
    const userID = userResult.insertId;
    await conn.query(
      'INSERT INTO Account (userID, providerID, password) VALUES (?, ?, ?)',
      [userID, 'credential', hash]
    );
    if (role !== 'rentee') {
      await conn.query(
        'INSERT INTO Renter (userID, renterName, renterEmail, renterPhone, renterAddress) VALUES (?, ?, ?, ?, ?)',
        [userID, name, email, phone || null, address || null]
      );
    }
    if (role !== 'renter') {
      await conn.query(
        'INSERT INTO Rentee (userID, renteeName, renteeEmail, renteePhone, renteeAddress) VALUES (?, ?, ?, ?, ?)',
        [userID, name, email, phone || null, address || null]
      );
    }
    await conn.commit();
    res.status(201).json({ ok: true });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function login(req, res) {
  let { email, password } = req.body;
  email = (email || '').trim().toLowerCase();

  const [users] = await pool.query(
    "SELECT u.userID, u.userName, a.password FROM `User` u JOIN Account a ON a.userID=u.userID AND a.providerID='credential' WHERE u.userEmail=?",
    [email]
  );
  // Always run bcrypt to prevent timing oracle (registered vs unknown email)
  const DUMMY = '$2a$10$abcdefghijklmnopqrstuuABC123defghijklmnopqrstuvwxyz01234';
  const user = users[0] || null;
  const ok = await bcrypt.compare(password || '', user ? user.password : DUMMY);
  if (!user || !ok) return res.status(401).json({ error: 'Invalid email or password' });

  const [rows] = await pool.query(
    'SELECT (SELECT adminID FROM Admin WHERE userID=?) AS adminID, (SELECT renterID FROM Renter WHERE userID=?) AS renterID, (SELECT renteeID FROM Rentee WHERE userID=?) AS renteeID',
    [user.userID, user.userID, user.userID]
  );
  const { adminID, renterID, renteeID } = rows[0];
  const role = adminID ? 'admin' : (renterID && renteeID) ? 'both' : renterID ? 'renter' : renteeID ? 'rentee' : null;
  if (!role) return res.status(403).json({ error: 'No role assigned' });

  const payload = {
    userID: user.userID,
    userName: user.userName,
    role,
    adminID: adminID || null,
    renterID: renterID || null,
    renteeID: renteeID || null,
  };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });

  await pool.query(
    'INSERT INTO Session (userID, token, sessionExpiresAt, ipAddress, userAgent) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), ?, ?)',
    [user.userID, hashToken(token), req.ip, (req.get('user-agent') || '').slice(0, 255)]
  );

  res.cookie('token', token, COOKIE_OPTS);
  res.json({ ...payload, idVerified: await hasVerifiedId(payload) });
}

async function logout(req, res) {
  const token = req.cookies.token;
  if (token) {
    await pool.query('DELETE FROM Session WHERE token=?', [hashToken(token)]);
  }
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  res.json({ ok: true });
}

async function me(req, res) {
  res.json({ ...req.user, idVerified: await hasVerifiedId(req.user) });
}

module.exports = { register, login, logout, me };
