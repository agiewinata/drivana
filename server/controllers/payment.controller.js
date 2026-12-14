const pool = require('../db');

async function pay(req, res) {
  const bookingID = req.params.id;
  const renteeID = req.user.renteeID;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [bookings] = await conn.query(
      'SELECT renteeID, bookingStatus, bookingTotalPrice FROM `Booking` WHERE bookingID=? FOR UPDATE',
      [bookingID]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Booking not found' });
    }
    const booking = bookings[0];

    if (booking.renteeID !== renteeID) {
      await conn.rollback();
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (booking.bookingStatus !== 'Approved') {
      await conn.rollback();
      return res.status(409).json({ error: 'Booking must be Approved to pay' });
    }

    const [payResult] = await conn.query(
      `INSERT INTO \`Payment\` (bookingID, paymentAmount, paymentMethod, paymentStatus, paidAt)
       VALUES (?, ?, 'Simulated', 'Held', NOW())`,
      [bookingID, booking.bookingTotalPrice]
    );
    await conn.query(
      "UPDATE `Booking` SET bookingStatus='Confirmed' WHERE bookingID=?",
      [bookingID]
    );
    await conn.commit();
    res.status(201).json({ paymentID: payResult.insertId, paymentStatus: 'Held' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function list(req, res) {
  const [rows] = await pool.query(
    `SELECT p.paymentID, p.bookingID, p.paymentAmount, p.paymentMethod, p.paymentStatus,
            p.paidAt, p.escrowReleaseDate,
            b.bookingStatus, b.bookingStartDate, b.bookingEndDate,
            v.vehicleMake, v.vehicleModel,
            (SELECT COUNT(*) FROM \`Dispute\` d WHERE d.bookingID = p.bookingID AND d.disputeStatus = 'Open') AS openDisputeCount
     FROM \`Payment\` p
     JOIN \`Booking\` b ON b.bookingID = p.bookingID
     JOIN \`Vehicle\` v ON v.vehicleVIN = b.vehicleVIN
     ORDER BY p.paidAt DESC`
  );
  res.json(rows.map(r => ({ ...r, openDisputeCount: Number(r.openDisputeCount) })));
}

async function release(req, res) {
  const paymentID = req.params.id;
  const [openDisputes] = await pool.query(
    `SELECT d.disputeID
     FROM \`Payment\` p
     JOIN \`Dispute\` d ON d.bookingID = p.bookingID
     WHERE p.paymentID = ? AND d.disputeStatus = 'Open'
     LIMIT 1`,
    [paymentID]
  );
  if (openDisputes.length > 0) {
    return res.status(409).json({ error: 'Cannot release payment while an open dispute exists for this booking' });
  }

  // Single-statement release per Global Constraints (verbatim)
  const [result] = await pool.query(
    `UPDATE \`Payment\` p
     JOIN \`Booking\` b ON b.bookingID = p.bookingID
     SET p.paymentStatus='Released', p.escrowReleaseDate=NOW()
     WHERE p.paymentID=? AND p.paymentStatus='Held' AND b.bookingStatus='Completed'`,
    [paymentID]
  );
  if (result.affectedRows === 0) {
    return res.status(409).json({ error: 'Payment must be Held and booking Completed' });
  }
  res.json({ ok: true });
}

module.exports = { pay, list, release };
