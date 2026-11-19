const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const booking = require('../controllers/booking.controller');
const { pay } = require('../controllers/payment.controller');

router.get('/',           verifyToken, booking.list);
router.post('/',          verifyToken, requireRole('rentee'), booking.create);
router.patch('/:id/status', verifyToken, requireRole('admin', 'rentee'), booking.updateStatus);
router.post('/:id/pay',   verifyToken, requireRole('rentee'), pay);

module.exports = router;
