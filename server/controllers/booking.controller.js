const pool = require('../db');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(s) {
  return DATE_RE.test(s) && !isNaN(Date.parse(s));
}

// Exact no-overlap SQL from Global Constraints — params: [vehicleVIN, endDate, startDate]
const OVERLAP_SQL =
  "SELECT bookingID FROM `Booking` WHERE vehicleVIN=? AND bookingStatus IN ('Confirmed','Approved','Active') AND bookingStartDate<=? AND bookingEndDate>=?";

// Allowed lifecycle transitions per role
const TRANSITIONS = {
  admin:  { Pending: ['Approved', 'Declined'], Confirmed: ['Active'], Active: ['Completed'] },
  rentee: { Pending: ['Cancelled'], Approved: ['Cancelled'] },
};

async function list(req, res) {
  const { role, profileID } = req.user;
  let where = '';
  const params = [];

  if (role === 'rentee') {
    where = 'WHERE b.renteeID=?';
    params.push(profileID);
  } else if (role === 'renter') {
    where = 'WHERE v.renterID=?';
    params.push(profileID);
  }
  // admin: no filter

  const sql = `
    SELECT b.bookingID, b.vehicleVIN, b.renteeID, b.approvedByAdminID,
           b.bookingStatus, b.bookingStartDate, b.bookingEndDate,
           b.bookingTotalPrice, b.bookingCreatedAt,
           v.vehicleMake, v.vehicleModel, v.vehiclePlateNumber AS vehiclePlate,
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

  const renteeID = req.user.profileID;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock vehicle row to serialise concurrent bookings
    const [vehicles] = await conn.query(
      'SELECT vehiclePricePerDay, vehicleStatus FROM `Vehicle` WHERE vehicleVIN=? FOR UPDATE',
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
  const { role, profileID } = req.user;

  if (!newStatus) return res.status(400).json({ error: 'status required' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [bookings] = await conn.query(
      'SELECT bookingID, vehicleVIN, renteeID, bookingStatus, bookingStartDate, bookingEndDate FROM `Booking` WHERE bookingID=? FOR UPDATE',
      [bookingID]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Booking not found' });
    }
    const booking = bookings[0];

    if (role === 'rentee' && booking.renteeID !== profileID) {
      await conn.rollback();
      return res.status(403).json({ error: 'Forbidden' });
    }

    const allowed = (TRANSITIONS[role] || {})[booking.bookingStatus] || [];
    if (!allowed.includes(newStatus)) {
      await conn.rollback();
      return res.status(409).json({ error: 'Invalid status transition' });
    }

    let extraSet = '';
    const updateParams = [newStatus];

    if (role === 'admin' && newStatus === 'Approved') {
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
      extraSet = ', approvedByAdminID=?';
      updateParams.push(profileID);
    }

    updateParams.push(bookingID);
    await conn.query(
      `UPDATE \`Booking\` SET bookingStatus=?${extraSet} WHERE bookingID=?`,
      updateParams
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
