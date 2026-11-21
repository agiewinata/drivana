'use strict';
const pool = require('../db');

async function getBookingParties(bookingID) {
  const [rows] = await pool.query(
    'SELECT b.renteeID, v.renterID FROM Booking b JOIN Vehicle v ON v.vehicleVIN = b.vehicleVIN WHERE b.bookingID = ?',
    [bookingID]
  );
  return rows[0] || null;
}

async function listMessages(req, res) {
  const bookingID = Number(req.params.id);
  const booking = await getBookingParties(bookingID);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (req.user.renteeID !== booking.renteeID && req.user.renterID !== booking.renterID) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const [messages] = await pool.query(
    `SELECT m.messageID, m.senderUserID, m.messageText, m.messageCreatedAt,
            u.userName AS senderName
     FROM Message m
     JOIN User u ON u.userID = m.senderUserID
     WHERE m.bookingID = ?
     ORDER BY m.messageID ASC`,
    [bookingID]
  );
  res.json(messages);
}

async function createMessage(req, res) {
  const bookingID = Number(req.params.id);
  const booking = await getBookingParties(bookingID);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  if (req.user.renteeID !== booking.renteeID && req.user.renterID !== booking.renterID) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { text } = req.body;
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'text is required' });
  }
  if (text.length > 1000) {
    return res.status(400).json({ error: 'text exceeds 1000 characters' });
  }

  const trimmed = text.trim();
  const [result] = await pool.query(
    'INSERT INTO Message (bookingID, senderUserID, messageText) VALUES (?, ?, ?)',
    [bookingID, req.user.userID, trimmed]
  );

  res.status(201).json({
    messageID: result.insertId,
    senderUserID: req.user.userID,
    senderName: req.user.userName,
    messageText: trimmed,
    messageCreatedAt: new Date(),
  });
}

module.exports = { listMessages, createMessage };
