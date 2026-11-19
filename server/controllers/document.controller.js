const fs = require('fs');
const pool = require('../db');

const RENTEE_TYPES = new Set(['KTP', 'SIM']);
const RENTER_TYPES = new Set(['STNK', 'Insurance', 'Photo']);

// Delete a file multer already saved, ignoring errors.
function cleanupFile(req) {
  if (req.file) fs.promises.unlink(req.file.path).catch(() => {});
}

// POST /api/documents
async function uploadDocument(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { documentType, vehicleVIN } = req.body;
  const fileURL = '/uploads/' + req.file.filename;

  if (RENTEE_TYPES.has(documentType)) {
    if (req.user.role !== 'rentee') {
      cleanupFile(req);
      return res.status(403).json({ error: 'Forbidden' });
    }
    const renteeID = req.user.profileID;
    let conn;
    let insertResult;
    try {
      conn = await pool.getConnection();
      await conn.beginTransaction();
      const [result] = await conn.query(
        'INSERT INTO `Document` (documentType, fileURL, renteeID) VALUES (?, ?, ?)',
        [documentType, fileURL, renteeID]
      );
      // Move status to Pending once they start uploading
      await conn.query(
        "UPDATE `Rentee` SET renteeVerificationStatus='Pending' WHERE renteeID=? AND renteeVerificationStatus='Unverified'",
        [renteeID]
      );
      await conn.commit();
      insertResult = result;
    } catch (err) {
      if (conn) await conn.rollback().catch(() => {});
      console.error(err);
      cleanupFile(req);
      return res.status(500).json({ error: 'Server error' });
    } finally {
      if (conn) conn.release();
    }
    return res.status(201).json({ documentID: insertResult.insertId, fileURL });
  }

  if (RENTER_TYPES.has(documentType)) {
    if (req.user.role !== 'renter') {
      cleanupFile(req);
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!vehicleVIN) {
      cleanupFile(req);
      return res.status(400).json({ error: 'vehicleVIN required' });
    }
    // Ownership check before acquiring a connection — avoids holding a connection during the check
    let ownerRows;
    try {
      [ownerRows] = await pool.query(
        'SELECT 1 FROM `Vehicle` WHERE vehicleVIN=? AND renterID=?',
        [vehicleVIN, req.user.profileID]
      );
    } catch (err) {
      console.error(err);
      cleanupFile(req);
      return res.status(500).json({ error: 'Server error' });
    }
    if (ownerRows.length === 0) {
      cleanupFile(req);
      return res.status(403).json({ error: 'Forbidden' });
    }
    let conn;
    let insertResult;
    try {
      conn = await pool.getConnection();
      await conn.beginTransaction();
      const [result] = await conn.query(
        'INSERT INTO `Document` (documentType, fileURL, vehicleVIN) VALUES (?, ?, ?)',
        [documentType, fileURL, vehicleVIN]
      );
      await conn.commit();
      insertResult = result;
    } catch (err) {
      if (conn) await conn.rollback().catch(() => {});
      console.error(err);
      cleanupFile(req);
      return res.status(500).json({ error: 'Server error' });
    } finally {
      if (conn) conn.release();
    }
    return res.status(201).json({ documentID: insertResult.insertId, fileURL });
  }

  cleanupFile(req);
  return res.status(400).json({ error: 'Invalid document type' });
}

// GET /api/documents/mine
async function getMyDocuments(req, res) {
  const { role, profileID } = req.user;
  if (role === 'admin') return res.status(403).json({ error: 'Forbidden' });

  let rows;
  if (role === 'rentee') {
    [rows] = await pool.query(
      'SELECT * FROM `Document` WHERE renteeID=? ORDER BY documentCreatedAt ASC',
      [profileID]
    );
  } else {
    // renter
    [rows] = await pool.query(
      'SELECT d.*, v.vehicleMake, v.vehicleModel, v.vehiclePlateNumber FROM `Document` d LEFT JOIN `Vehicle` v ON d.vehicleVIN = v.vehicleVIN WHERE d.vehicleVIN IN (SELECT vehicleVIN FROM `Vehicle` WHERE renterID=?) ORDER BY d.documentCreatedAt ASC',
      [profileID]
    );
  }
  return res.json(rows);
}

// GET /api/documents  (admin only)
async function listPendingDocuments(_req, res) {
  const [rows] = await pool.query(
    `SELECT d.*,
            r.renteeName,
            v.vehicleMake, v.vehicleModel, v.vehiclePlateNumber
     FROM \`Document\` d
     LEFT JOIN \`Rentee\` r ON d.renteeID = r.renteeID
     LEFT JOIN \`Vehicle\` v ON d.vehicleVIN = v.vehicleVIN
     WHERE d.documentVerificationStatus = 'Pending'
     ORDER BY d.documentCreatedAt ASC`
  );
  return res.json(rows);
}

// PATCH /api/documents/:id/verify  (admin only)
async function verifyDocument(req, res) {
  const { status } = req.body;
  if (!['Verified', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const docID = req.params.id;
  const adminID = req.user.profileID;

  const [result] = await pool.query(
    "UPDATE `Document` SET documentVerificationStatus=?, verifiedByAdminID=?, verifiedAt=NOW() WHERE documentID=?",
    [status, adminID, docID]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });

  // If this is a rentee document and status is Verified, check full verification
  if (status === 'Verified') {
    const [[doc]] = await pool.query(
      'SELECT renteeID FROM `Document` WHERE documentID=?',
      [docID]
    );
    if (doc && doc.renteeID != null) {
      const renteeID = doc.renteeID;
      await pool.query(
        `UPDATE \`Rentee\` SET renteeVerificationStatus='Verified'
         WHERE renteeID=?
           AND (SELECT COUNT(DISTINCT documentType)
                FROM \`Document\`
                WHERE renteeID=?
                  AND documentType IN ('KTP','SIM')
                  AND documentVerificationStatus='Verified') = 2`,
        [renteeID, renteeID]
      );
    }
  }

  return res.json({ ok: true });
}

module.exports = { uploadDocument, getMyDocuments, listPendingDocuments, verifyDocument };
