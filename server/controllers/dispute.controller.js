'use strict';
const fs = require('fs');
const pool = require('../db');

const DISPUTABLE_STATUSES = ['Confirmed', 'Active', 'Completed'];
const RESOLVE_STATUSES = ['Resolved', 'Closed'];

function cleanupFiles(files) {
  if (!Array.isArray(files)) return;
  for (const f of files) {
    if (f?.path) fs.promises.unlink(f.path).catch(() => {});
  }
}

function isTruthyFlag(val) {
  return val === true || val === 'true' || val === '1' || val === 1;
}

function parseSnapshot(val) {
  if (val == null) return null;
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch { return null; }
  }
  return val;
}

async function getBookingContext(bookingID) {
  const [rows] = await pool.query(
    `SELECT b.bookingID, b.renteeID, b.bookingStatus,
            v.renterID,
            e.userID AS renteeUserID, e.renteeName,
            r.userID AS renterUserID, r.renterName
     FROM \`Booking\` b
     JOIN \`Vehicle\` v ON v.vehicleVIN = b.vehicleVIN
     JOIN \`Rentee\` e ON e.renteeID = b.renteeID
     JOIN \`Renter\` r ON r.renterID = v.renterID
     WHERE b.bookingID = ?`,
    [bookingID]
  );
  return rows[0] || null;
}

async function fetchAttachmentsForDisputes(disputeIDs) {
  if (!disputeIDs.length) return new Map();
  const [rows] = await pool.query(
    `SELECT da.attachmentID, da.disputeID, da.uploadedByUserID, u.userName AS uploadedByName,
            da.attachmentType, da.fileURL, da.fileName, da.mimeType, da.chatSnapshot, da.attachmentCreatedAt
     FROM \`DisputeAttachment\` da
     JOIN \`User\` u ON u.userID = da.uploadedByUserID
     WHERE da.disputeID IN (?)
     ORDER BY da.attachmentID ASC`,
    [disputeIDs]
  );
  const byDispute = new Map();
  for (const row of rows) {
    const formatted = { ...row, chatSnapshot: parseSnapshot(row.chatSnapshot) };
    if (!byDispute.has(row.disputeID)) byDispute.set(row.disputeID, []);
    byDispute.get(row.disputeID).push(formatted);
  }
  return byDispute;
}

async function insertEvidenceRows(conn, {
  disputeID,
  userID,
  userName,
  booking,
  files,
  includeBookingChat,
  includeDirectChat,
}) {
  const created = [];

  for (const file of files || []) {
    const attachmentType = file.mimetype.startsWith('image/') ? 'image' : 'document';
    const fileURL = '/uploads/' + file.filename;
    const fileName = (file.originalname || file.filename).slice(0, 255);
    const [res] = await conn.query(
      `INSERT INTO \`DisputeAttachment\`
       (disputeID, uploadedByUserID, attachmentType, fileURL, fileName, mimeType)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [disputeID, userID, attachmentType, fileURL, fileName, file.mimetype]
    );
    created.push({
      attachmentID: res.insertId,
      disputeID,
      uploadedByUserID: userID,
      uploadedByName: userName,
      attachmentType,
      fileURL,
      fileName,
      mimeType: file.mimetype,
      chatSnapshot: null,
      attachmentCreatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    });
  }

  if (includeBookingChat) {
    const [msgs] = await conn.query(
      `SELECT m.messageID, m.senderUserID, u.userName AS senderName,
              m.messageText AS text, m.messageCreatedAt AS createdAt
       FROM \`Message\` m
       JOIN \`User\` u ON u.userID = m.senderUserID
       WHERE m.bookingID = ?
       ORDER BY m.messageID ASC`,
      [booking.bookingID]
    );
    if (msgs.length > 0) {
      const label = `Booking #${booking.bookingID} Chat (${msgs.length} message${msgs.length === 1 ? '' : 's'})`;
      const [res] = await conn.query(
        `INSERT INTO \`DisputeAttachment\`
         (disputeID, uploadedByUserID, attachmentType, fileName, chatSnapshot)
         VALUES (?, ?, 'booking_chat', ?, ?)`,
        [disputeID, userID, label, JSON.stringify(msgs)]
      );
      created.push({
        attachmentID: res.insertId,
        disputeID,
        uploadedByUserID: userID,
        uploadedByName: userName,
        attachmentType: 'booking_chat',
        fileURL: null,
        fileName: label,
        mimeType: null,
        chatSnapshot: msgs,
        attachmentCreatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
    }
  }

  if (includeDirectChat) {
    const [dms] = await conn.query(
      `SELECT dm.dmID, dm.senderUserID, u.userName AS senderName,
              dm.messageText AS text, dm.dmCreatedAt AS createdAt,
              CONCAT_WS(' ', v.vehicleMake, v.vehicleModel) AS vehicleLabel
       FROM \`DirectMessage\` dm
       JOIN \`User\` u ON u.userID = dm.senderUserID
       LEFT JOIN \`Vehicle\` v ON v.vehicleVIN = dm.vehicleVIN
       WHERE (dm.senderUserID = ? AND dm.recipientUserID = ?)
          OR (dm.senderUserID = ? AND dm.recipientUserID = ?)
       ORDER BY dm.dmID ASC`,
      [booking.renteeUserID, booking.renterUserID, booking.renterUserID, booking.renteeUserID]
    );
    if (dms.length > 0) {
      const label = `Direct Messages · ${booking.renteeName} & ${booking.renterName} (${dms.length} message${dms.length === 1 ? '' : 's'})`;
      const [res] = await conn.query(
        `INSERT INTO \`DisputeAttachment\`
         (disputeID, uploadedByUserID, attachmentType, fileName, chatSnapshot)
         VALUES (?, ?, 'direct_chat', ?, ?)`,
        [disputeID, userID, label, JSON.stringify(dms)]
      );
      created.push({
        attachmentID: res.insertId,
        disputeID,
        uploadedByUserID: userID,
        uploadedByName: userName,
        attachmentType: 'direct_chat',
        fileURL: null,
        fileName: label,
        mimeType: null,
        chatSnapshot: dms,
        attachmentCreatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
    }
  }

  return created;
}

async function getChatSummary(req, res) {
  const bookingID = Number(req.params.bookingId);
  if (!Number.isInteger(bookingID) || bookingID <= 0) {
    return res.status(400).json({ error: 'Invalid booking ID' });
  }

  const booking = await getBookingContext(bookingID);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const isRentee = booking.renteeID === req.user.renteeID;
  const isRenter = booking.renterID === req.user.renterID;
  if (!isRentee && !isRenter) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const [[bookingChatRow]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM `Message` WHERE bookingID = ?',
    [bookingID]
  );
  const [[directChatRow]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM \`DirectMessage\`
     WHERE (senderUserID = ? AND recipientUserID = ?)
        OR (senderUserID = ? AND recipientUserID = ?)`,
    [booking.renteeUserID, booking.renterUserID, booking.renterUserID, booking.renteeUserID]
  );

  res.json({
    bookingChatCount: Number(bookingChatRow.cnt),
    directChatCount: Number(directChatRow.cnt),
    otherPartyName: isRentee ? booking.renterName : booking.renteeName,
  });
}

async function list(req, res) {
  const { role, renteeID, renterID } = req.user;
  let where = '';
  const params = [];

  if (role !== 'admin') {
    where = 'WHERE b.renteeID = ? OR v.renterID = ?';
    params.push(renteeID, renterID);
  }

  const [rows] = await pool.query(
    `SELECT d.disputeID, d.bookingID, d.resolvedByAdminID, d.raisedBy,
            d.disputeDescription, d.disputeStatus, d.resolvedAt, d.disputeCreatedAt,
            b.bookingStatus, b.bookingStartDate, b.bookingEndDate, b.bookingTotalPrice, b.renteeID,
            v.vehicleVIN, v.vehicleMake, v.vehicleModel, v.vehiclePlateNumber, v.renterID,
            e.renteeName, r.renterName,
            p.paymentStatus,
            a.adminName AS resolvedByAdminName
     FROM \`Dispute\` d
     JOIN \`Booking\` b ON b.bookingID = d.bookingID
     JOIN \`Vehicle\` v ON v.vehicleVIN = b.vehicleVIN
     JOIN \`Rentee\` e ON e.renteeID = b.renteeID
     JOIN \`Renter\` r ON r.renterID = v.renterID
     LEFT JOIN \`Payment\` p ON p.bookingID = b.bookingID
     LEFT JOIN \`Admin\` a ON a.adminID = d.resolvedByAdminID
     ${where}
     ORDER BY FIELD(d.disputeStatus, 'Open', 'Resolved', 'Closed') ASC, d.disputeCreatedAt DESC`,
    params
  );

  const byDispute = await fetchAttachmentsForDisputes(rows.map(r => r.disputeID));
  res.json(rows.map(row => ({
    ...row,
    attachments: byDispute.get(row.disputeID) || [],
  })));
}

async function create(req, res) {
  const files = req.files || [];
  const bookingID = Number(req.body.bookingID);
  if (!Number.isInteger(bookingID) || bookingID <= 0) {
    cleanupFiles(files);
    return res.status(400).json({ error: 'Valid bookingID is required' });
  }

  const rawDesc = req.body.description;
  if (!rawDesc || typeof rawDesc !== 'string' || rawDesc.trim().length < 10) {
    cleanupFiles(files);
    return res.status(400).json({ error: 'Description must be at least 10 characters' });
  }
  if (rawDesc.trim().length > 2000) {
    cleanupFiles(files);
    return res.status(400).json({ error: 'Description exceeds 2000 characters' });
  }

  const booking = await getBookingContext(bookingID);
  if (!booking) {
    cleanupFiles(files);
    return res.status(404).json({ error: 'Booking not found' });
  }

  let raisedBy = null;
  if (booking.renteeID === req.user.renteeID) raisedBy = 'Rentee';
  else if (booking.renterID === req.user.renterID) raisedBy = 'Renter';

  if (!raisedBy) {
    cleanupFiles(files);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (!DISPUTABLE_STATUSES.includes(booking.bookingStatus)) {
    cleanupFiles(files);
    return res.status(409).json({ error: 'Disputes can only be raised on Confirmed, Active, or Completed bookings' });
  }

  const [existing] = await pool.query(
    "SELECT disputeID FROM `Dispute` WHERE bookingID = ? AND disputeStatus = 'Open' LIMIT 1",
    [bookingID]
  );
  if (existing.length > 0) {
    cleanupFiles(files);
    return res.status(409).json({ error: 'An open dispute already exists for this booking' });
  }

  const description = rawDesc.trim();
  const includeBookingChat = isTruthyFlag(req.body.includeBookingChat);
  const includeDirectChat = isTruthyFlag(req.body.includeDirectChat);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      "INSERT INTO `Dispute` (bookingID, raisedBy, disputeDescription, disputeStatus) VALUES (?, ?, ?, 'Open')",
      [bookingID, raisedBy, description]
    );
    const disputeID = result.insertId;

    const attachments = await insertEvidenceRows(conn, {
      disputeID,
      userID: req.user.userID,
      userName: req.user.userName,
      booking,
      files,
      includeBookingChat,
      includeDirectChat,
    });

    const [createdRows] = await conn.query(
      'SELECT disputeCreatedAt FROM `Dispute` WHERE disputeID = ?',
      [disputeID]
    );
    await conn.commit();

    res.status(201).json({
      disputeID,
      bookingID,
      raisedBy,
      disputeDescription: description,
      disputeStatus: 'Open',
      disputeCreatedAt: createdRows[0]?.disputeCreatedAt || new Date().toISOString().slice(0, 19).replace('T', ' '),
      attachments,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    cleanupFiles(files);
    throw err;
  } finally {
    conn.release();
  }
}

async function addAttachments(req, res) {
  const files = req.files || [];
  const disputeID = Number(req.params.id);
  if (!Number.isInteger(disputeID) || disputeID <= 0) {
    cleanupFiles(files);
    return res.status(400).json({ error: 'Invalid dispute ID' });
  }

  const [disputeRows] = await pool.query(
    'SELECT disputeID, bookingID, disputeStatus FROM `Dispute` WHERE disputeID = ?',
    [disputeID]
  );
  if (disputeRows.length === 0) {
    cleanupFiles(files);
    return res.status(404).json({ error: 'Dispute not found' });
  }
  const dispute = disputeRows[0];

  const booking = await getBookingContext(dispute.bookingID);
  const isParty =
    booking && (booking.renteeID === req.user.renteeID || booking.renterID === req.user.renterID);
  if (!isParty) {
    cleanupFiles(files);
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (dispute.disputeStatus !== 'Open') {
    cleanupFiles(files);
    return res.status(409).json({ error: 'Cannot add evidence to a closed or resolved dispute' });
  }

  const includeBookingChat = isTruthyFlag(req.body.includeBookingChat);
  const includeDirectChat = isTruthyFlag(req.body.includeDirectChat);

  if (files.length === 0 && !includeBookingChat && !includeDirectChat) {
    return res.status(400).json({ error: 'Attach at least one file or chat conversation' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const attachments = await insertEvidenceRows(conn, {
      disputeID,
      userID: req.user.userID,
      userName: req.user.userName,
      booking,
      files,
      includeBookingChat,
      includeDirectChat,
    });

    if (attachments.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'Selected chat conversation has no messages to attach' });
    }

    await conn.commit();
    res.status(201).json({ attachments });
  } catch (err) {
    await conn.rollback().catch(() => {});
    cleanupFiles(files);
    throw err;
  } finally {
    conn.release();
  }
}

async function updateStatus(req, res) {
  const disputeID = Number(req.params.id);
  if (!Number.isInteger(disputeID) || disputeID <= 0) {
    return res.status(400).json({ error: 'Invalid dispute ID' });
  }

  const { status } = req.body;
  if (!RESOLVE_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status must be Resolved or Closed' });
  }

  const [rows] = await pool.query(
    'SELECT disputeStatus FROM `Dispute` WHERE disputeID = ?',
    [disputeID]
  );
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Dispute not found' });
  }
  if (rows[0].disputeStatus !== 'Open') {
    return res.status(409).json({ error: 'Dispute is already ' + rows[0].disputeStatus });
  }

  await pool.query(
    'UPDATE `Dispute` SET disputeStatus = ?, resolvedByAdminID = ?, resolvedAt = NOW() WHERE disputeID = ?',
    [status, req.user.adminID, disputeID]
  );

  res.json({ ok: true });
}

module.exports = { getChatSummary, list, create, addAttachments, updateStatus };
