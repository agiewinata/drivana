const crypto = require('node:crypto');
const pool = require('../db');

const VALID_TYPES = ['Sedan', 'SUV', 'MPV', 'Hatchback', 'Pickup', 'Other'];
const VALID_STATUSES = ['Approved', 'Rejected', 'Unavailable'];

async function listMine(req, res) {
  const [rows] = await pool.query(
    'SELECT * FROM `Vehicle` WHERE renterID=? ORDER BY vehicleCreatedAt DESC',
    [req.user.renterID]
  );
  res.json(rows);
}

async function listPending(req, res) {
  const [rows] = await pool.query(
    "SELECT v.*, r.renterName FROM `Vehicle` v JOIN `Renter` r ON r.renterID=v.renterID WHERE v.vehicleStatus='Pending'"
  );
  res.json(rows);
}

async function listApproved(req, res) {
  const [rows] = await pool.query(
    "SELECT v.*, (SELECT fileURL FROM `Document` d WHERE d.vehicleVIN=v.vehicleVIN AND d.documentType='Photo' ORDER BY d.documentID LIMIT 1) AS photoURL FROM `Vehicle` v WHERE v.vehicleStatus='Approved'"
  );
  res.json(rows);
}

async function getOne(req, res) {
  const vin = req.params.vin.toUpperCase();
  const [rows] = await pool.query(
    'SELECT v.*, r.renterName, r.userID AS renterUserID FROM `Vehicle` v JOIN `Renter` r ON r.renterID=v.renterID WHERE v.vehicleVIN=? AND v.vehicleStatus=\'Approved\'',
    [vin]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
  const vehicle = rows[0];
  const [photos] = await pool.query(
    "SELECT fileURL FROM `Document` WHERE vehicleVIN=? AND documentType='Photo' ORDER BY documentID",
    [vin]
  );
  vehicle.photos = photos.map(p => p.fileURL);
  res.json(vehicle);
}

async function getBookedDates(req, res) {
  const vin = req.params.vin.toUpperCase();
  const [rows] = await pool.query(
    "SELECT bookingStartDate AS start, bookingEndDate AS end FROM `Booking` WHERE vehicleVIN=? AND bookingStatus IN ('Confirmed','Approved','Active') ORDER BY bookingStartDate",
    [vin]
  );
  res.json(rows);
}

async function createVehicle(req, res) {
  let { vehicleVIN, vehicleMake, vehicleModel, vehicleYear, vehiclePlateNumber, vehicleType, vehicleCity, vehiclePricePerDay } = req.body;

  vehicleVIN = (vehicleVIN || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{17}$/.test(vehicleVIN)) return res.status(400).json({ error: 'Invalid VIN' });

  vehicleMake = (vehicleMake || '').trim();
  if (!vehicleMake || vehicleMake.length > 50) return res.status(400).json({ error: 'Invalid make' });

  vehicleModel = (vehicleModel || '').trim();
  if (!vehicleModel || vehicleModel.length > 50) return res.status(400).json({ error: 'Invalid model' });

  vehicleCity = (vehicleCity || '').trim();
  if (!vehicleCity || vehicleCity.length > 50) return res.status(400).json({ error: 'Invalid city' });

  if (!VALID_TYPES.includes(vehicleType)) return res.status(400).json({ error: 'Invalid type' });

  const currentYear = new Date().getFullYear();
  vehicleYear = parseInt(vehicleYear, 10);
  if (!Number.isInteger(vehicleYear) || vehicleYear < 1980 || vehicleYear > currentYear + 1)
    return res.status(400).json({ error: 'Invalid year' });

  vehiclePlateNumber = (vehiclePlateNumber || '').trim().toUpperCase();
  if (!vehiclePlateNumber || vehiclePlateNumber.length > 15)
    return res.status(400).json({ error: 'Invalid plate' });

  const price = Number(vehiclePricePerDay);
  if (!Number.isFinite(price) || price <= 0 || price > 100000000)
    return res.status(400).json({ error: 'Invalid price' });

  const listingCode = 'DRV-' + crypto.randomBytes(3).toString('hex').toUpperCase();

  await pool.query(
    'INSERT INTO `Vehicle` (vehicleVIN, renterID, listingCode, vehicleMake, vehicleModel, vehicleYear, vehiclePlateNumber, vehicleType, vehicleCity, vehiclePricePerDay) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [vehicleVIN, req.user.renterID, listingCode, vehicleMake, vehicleModel, vehicleYear, vehiclePlateNumber, vehicleType, vehicleCity, price]
  );

  res.status(201).json({ vehicleVIN, listingCode });
}

async function updateStatus(req, res) {
  const vin = req.params.vin.toUpperCase();
  const { status } = req.body;
  if (!VALID_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const [result] = await pool.query(
    'UPDATE `Vehicle` SET vehicleStatus=? WHERE vehicleVIN=?',
    [status, vin]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
}

async function listAll(req, res) {
  const sql = `
    SELECT v.*, r.renterName
    FROM \`Vehicle\` v
    JOIN \`Renter\` r ON r.renterID = v.renterID
    ORDER BY v.vehicleCreatedAt DESC
  `;
  const [rows] = await pool.query(sql);
  res.json(rows);
}

module.exports = { listMine, listPending, listApproved, getOne, getBookedDates, createVehicle, updateStatus, listAll };
