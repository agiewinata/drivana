'use strict';
const pool = require('../db');

const ROLE_SELECT = `
  CASE
    WHEN a.adminID IS NOT NULL THEN 'admin'
    WHEN r.renterID IS NOT NULL AND e.renteeID IS NOT NULL THEN 'both'
    WHEN r.renterID IS NOT NULL THEN 'renter'
    WHEN e.renteeID IS NOT NULL THEN 'rentee'
    ELSE NULL
  END AS role
`;

async function getUserSummary(userID) {
  const [rows] = await pool.query(
    `SELECT u.userID, u.userName, ${ROLE_SELECT}
     FROM \`User\` u
     LEFT JOIN \`Admin\` a ON a.userID = u.userID
     LEFT JOIN \`Renter\` r ON r.userID = u.userID
     LEFT JOIN \`Rentee\` e ON e.userID = u.userID
     WHERE u.userID = ?`,
    [userID]
  );
  return rows[0] || null;
}

async function searchUsers(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const me = req.user.userID;

  let sql = `
    SELECT u.userID, u.userName, ${ROLE_SELECT}
    FROM \`User\` u
    LEFT JOIN \`Admin\` a ON a.userID = u.userID
    LEFT JOIN \`Renter\` r ON r.userID = u.userID
    LEFT JOIN \`Rentee\` e ON e.userID = u.userID
    WHERE u.userID <> ?
  `;
  const params = [me];

  if (q) {
    sql += ' AND u.userName LIKE ?';
    params.push(`%${q}%`);
  }

  sql += ' ORDER BY u.userName ASC LIMIT 25';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}

async function getUnreadCount(req, res) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS unreadCount FROM `DirectMessage` WHERE recipientUserID = ? AND isRead = FALSE',
    [req.user.userID]
  );
  res.json({ unreadCount: Number(rows[0].unreadCount) });
}

async function listConversations(req, res) {
  const me = req.user.userID;
  const [rows] = await pool.query(
    `SELECT
       conv.otherUserID,
       u.userName AS otherUserName,
       ${ROLE_SELECT.replace('AS role', 'AS otherRole')},
       conv.unreadCount,
       lastMsg.dmID AS lastDmID,
       lastMsg.senderUserID AS lastSenderUserID,
       lastMsg.messageText AS lastMessageText,
       lastMsg.dmCreatedAt AS lastMessageAt,
       lastMsg.vehicleVIN,
       v.vehicleMake,
       v.vehicleModel
     FROM (
       SELECT
         CASE WHEN senderUserID = ? THEN recipientUserID ELSE senderUserID END AS otherUserID,
         MAX(dmID) AS lastDmID,
         SUM(CASE WHEN recipientUserID = ? AND isRead = FALSE THEN 1 ELSE 0 END) AS unreadCount
       FROM \`DirectMessage\`
       WHERE senderUserID = ? OR recipientUserID = ?
       GROUP BY otherUserID
     ) conv
     JOIN \`DirectMessage\` lastMsg ON lastMsg.dmID = conv.lastDmID
     JOIN \`User\` u ON u.userID = conv.otherUserID
     LEFT JOIN \`Admin\` a ON a.userID = u.userID
     LEFT JOIN \`Renter\` r ON r.userID = u.userID
     LEFT JOIN \`Rentee\` e ON e.userID = u.userID
     LEFT JOIN \`Vehicle\` v ON v.vehicleVIN = lastMsg.vehicleVIN
     ORDER BY conv.lastDmID DESC`,
    [me, me, me, me]
  );

  res.json(rows.map(row => ({
    ...row,
    unreadCount: Number(row.unreadCount),
  })));
}

async function getThread(req, res) {
  const me = req.user.userID;
  const otherUserID = Number(req.params.userId);
  if (!Number.isInteger(otherUserID) || otherUserID <= 0) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }
  if (otherUserID === me) {
    return res.status(400).json({ error: 'Cannot message yourself' });
  }

  const otherUser = await getUserSummary(otherUserID);
  if (!otherUser) return res.status(404).json({ error: 'User not found' });

  await pool.query(
    'UPDATE `DirectMessage` SET isRead = TRUE WHERE senderUserID = ? AND recipientUserID = ? AND isRead = FALSE',
    [otherUserID, me]
  );

  const [messages] = await pool.query(
    `SELECT
       dm.dmID,
       dm.senderUserID,
       dm.recipientUserID,
       u.userName AS senderName,
       dm.vehicleVIN,
       v.vehicleMake,
       v.vehicleModel,
       dm.messageText,
       dm.isRead,
       dm.dmCreatedAt
     FROM \`DirectMessage\` dm
     JOIN \`User\` u ON u.userID = dm.senderUserID
     LEFT JOIN \`Vehicle\` v ON v.vehicleVIN = dm.vehicleVIN
     WHERE (dm.senderUserID = ? AND dm.recipientUserID = ?)
        OR (dm.senderUserID = ? AND dm.recipientUserID = ?)
     ORDER BY dm.dmID ASC`,
    [me, otherUserID, otherUserID, me]
  );

  res.json({
    otherUser,
    messages: messages.map(m => ({ ...m, isRead: Boolean(m.isRead) })),
  });
}

async function sendDirectMessage(req, res) {
  const me = req.user.userID;
  const otherUserID = Number(req.params.userId);
  if (!Number.isInteger(otherUserID) || otherUserID <= 0) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }
  if (otherUserID === me) {
    return res.status(400).json({ error: 'Cannot message yourself' });
  }

  const otherUser = await getUserSummary(otherUserID);
  if (!otherUser) return res.status(404).json({ error: 'User not found' });

  const { text, vehicleVIN } = req.body;
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'text is required' });
  }
  if (text.length > 1000) {
    return res.status(400).json({ error: 'text exceeds 1000 characters' });
  }

  let resolvedVin = null;
  let vehicleMeta = null;
  if (vehicleVIN && typeof vehicleVIN === 'string' && vehicleVIN.trim()) {
    const cleanVin = vehicleVIN.trim().toUpperCase();
    const [vRows] = await pool.query(
      'SELECT vehicleVIN, vehicleMake, vehicleModel FROM `Vehicle` WHERE vehicleVIN = ?',
      [cleanVin]
    );
    if (vRows.length === 0) {
      return res.status(400).json({ error: 'Vehicle not found' });
    }
    resolvedVin = vRows[0].vehicleVIN;
    vehicleMeta = vRows[0];
  }

  const trimmed = text.trim();
  const [result] = await pool.query(
    'INSERT INTO `DirectMessage` (senderUserID, recipientUserID, vehicleVIN, messageText) VALUES (?, ?, ?, ?)',
    [me, otherUserID, resolvedVin, trimmed]
  );

  const [createdRows] = await pool.query(
    'SELECT dmCreatedAt FROM `DirectMessage` WHERE dmID = ?',
    [result.insertId]
  );

  res.status(201).json({
    dmID: result.insertId,
    senderUserID: me,
    recipientUserID: otherUserID,
    senderName: req.user.userName,
    vehicleVIN: resolvedVin,
    vehicleMake: vehicleMeta?.vehicleMake || null,
    vehicleModel: vehicleMeta?.vehicleModel || null,
    messageText: trimmed,
    isRead: false,
    dmCreatedAt: createdRows[0]?.dmCreatedAt || new Date().toISOString().slice(0, 19).replace('T', ' '),
  });
}

module.exports = {
  searchUsers,
  getUnreadCount,
  listConversations,
  getThread,
  sendDirectMessage,
};
