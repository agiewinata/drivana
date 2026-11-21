const express = require('express');
const router = express.Router();
const { verifyToken, requireRole, requireAdmin, requireVerifiedId } = require('../middleware/auth');
const v = require('../controllers/vehicle.controller');

// Static paths before /:vin to avoid shadowing
router.get('/mine', verifyToken, requireRole('renter', 'both'), v.listMine);
router.get('/pending', verifyToken, requireAdmin, v.listPending);
router.get('/all', verifyToken, requireAdmin, v.listAll);
router.get('/', v.listApproved);
router.get('/:vin', v.getOne);
router.get('/:vin/booked-dates', v.getBookedDates);
router.post('/', verifyToken, requireRole('renter'), requireVerifiedId, v.createVehicle);
router.patch('/:vin/status', verifyToken, requireAdmin, v.updateStatus);

module.exports = router;
