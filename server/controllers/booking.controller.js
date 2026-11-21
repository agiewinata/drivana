const pool = require('../db');
const { hasVerifiedId } = require('../middleware/auth');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(s) {
  return DATE_RE.test(s) && !isNaN(Date.parse(s));
}

// Exact no-overlap SQL from Global Constraints — params: [vehicleVIN, endDate, startDate]
const OVERLAP_SQL =
  "SELECT bookingID FROM `Booking` WHERE vehicleVIN=? AND bookingStatus IN ('Confirmed','Approved','Active') AND bookingStartDate<=? AND bookingEndDate>=?";

// Allowed lifecycle transitions per side
const TRANSITIONS = {
  renter: { Pending: ['Approved', 'Declined'], Confirmed: ['Active'], Active: ['Completed'] },
  rentee: { Pending: ['Cancelled'], Approved: ['Cancelled'] },
};

async function list(req, res) {
  const { role, renteeID, renterID } = req.user;
  let where = '';
  const params = [];

  if (role !== 'admin') {
    where = 'WHERE b.renteeID=? OR v.renterID=?';
    params.push(renteeID, renterID);
  }
  // admin: no filter

  const sql = `
    SELECT b.bookingID, b.vehicleVIN, b.renteeID, b.approvedByAdminID,
           b.bookingStatus, b.bookingStartDate, b.bookingEndDate,
           b.bookingTotalPrice, b.bookingCreatedAt,
           v.vehicleMake, v.vehicleModel, v.vehiclePlateNumber, v.renterID,
           r.renteeName, r.renteeVerificationStatus,
           p.paymentID, p.paymentStatus
    FROM \`Booking\` b
    JOIN \`Vehicle\` v ON v.vehicleVIN = b.vehicleVIN
    JOIN \`Rentee\` r ON r.renteeID = b.renteeID
    LEFT JOIN \`Payment\` p ON p.bookingID = b.bookingID
    ${where}
    ORDER BY b.bookingCreatedAt DESC
  `;
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}

async function create(req, res) {
  const { vehicleVIN, startDate, endDate } = req.body;

  if (!vehicleVIN)
    return res.status(400).json({ error: 'vehicleVIN required' });
  if (!isRealDate(startDate) || !isRealDate(endDate))
    return res.status(400).json({ error: 'Invalid date format' });

  const today = new Date().toLocaleDateString('en-CA');
  if (startDate < today)
    return res.status(400).json({ error: 'startDate must be today or later' });
  if (endDate < startDate)
    return res.status(400).json({ error: 'endDate must be >= startDate' });

  const renteeID = req.user.renteeID;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock vehicle row to serialise concurrent bookings
    const [vehicles] = await conn.query(
      'SELECT vehiclePricePerDay, vehicleStatus, renterID FROM `Vehicle` WHERE vehicleVIN=? FOR UPDATE',
      [vehicleVIN]
    );
    if (vehicles.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    if (vehicles[0].vehicleStatus !== 'Approved') {
      await conn.rollback();
      return res.status(409).json({ error: 'Vehicle not available' });
    }
    if (vehicles[0].renterID === req.user.renterID) {
      await conn.rollback();
      return res.status(403).json({ error: 'You cannot book your own car' });
    }

    // No-overlap check
    const [overlaps] = await conn.query(OVERLAP_SQL, [vehicleVIN, endDate, startDate]);
    if (overlaps.length > 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'Those dates are already booked' });
    }

    // Price computed server-side (inclusive days)
    const days = (Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1;
    const bookingTotalPrice = days * Number(vehicles[0].vehiclePricePerDay);

    const [result] = await conn.query(
      `INSERT INTO \`Booking\` (vehicleVIN, renteeID, bookingStartDate, bookingEndDate, bookingTotalPrice, bookingStatus)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [vehicleVIN, renteeID, startDate, endDate, bookingTotalPrice]
    );
    await conn.commit();
    res.status(201).json({ bookingID: result.insertId, bookingTotalPrice });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function updateStatus(req, res) {
  const bookingID = req.params.id;
  const { status: newStatus } = req.body;
  const { renteeID, renterID } = req.user;

  if (!newStatus) return res.status(400).json({ error: 'status required' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [bookings] = await conn.query(
      'SELECT b.bookingID, b.vehicleVIN, b.renteeID, b.bookingStatus, b.bookingStartDate, b.bookingEndDate, v.renterID FROM `Booking` b JOIN `Vehicle` v ON v.vehicleVIN=b.vehicleVIN WHERE b.bookingID=? FOR UPDATE',
      [bookingID]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Booking not found' });
    }
    const booking = bookings[0];

    // Determine which side the user is acting as
    const side = booking.renteeID === renteeID ? 'rentee' : booking.renterID === renterID ? 'renter' : null;
    if (!side) {
      await conn.rollback();
      return res.status(403).json({ error: 'Forbidden' });
    }

    const allowed = (TRANSITIONS[side] || {})[booking.bookingStatus] || [];
    if (!allowed.includes(newStatus)) {
      await conn.rollback();
      return res.status(409).json({ error: 'Invalid status transition' });
    }

    if (side === 'renter' && newStatus === 'Approved') {
      // Gate: renter must have a verified identity document to approve bookings
      if (!(await hasVerifiedId(req.user))) {
        await conn.rollback();
        return res.status(403).json({ error: 'Upload an identity document (KTP or SIM) and wait for verification first' });
      }
      // Lock vehicle, then verify no other confirmed/approved/active booking overlaps
      await conn.query(
        'SELECT vehicleVIN FROM `Vehicle` WHERE vehicleVIN=? FOR UPDATE',
        [booking.vehicleVIN]
      );
      const [overlaps] = await conn.query(
        OVERLAP_SQL + ' AND bookingID<>?',
        [booking.vehicleVIN, booking.bookingEndDate, booking.bookingStartDate, bookingID]
      );
      if (overlaps.length > 0) {
        await conn.rollback();
        return res.status(409).json({ error: 'Those dates are already booked' });
      }
    }

    await conn.query(
      'UPDATE `Booking` SET bookingStatus=? WHERE bookingID=?',
      [newStatus, bookingID]
    );
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { list, create, updateStatus };
