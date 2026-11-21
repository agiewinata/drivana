const express = require('express');
const router = express.Router();
const { verifyToken, requireRole, requireVerifiedId } = require('../middleware/auth');
const booking = require('../controllers/booking.controller');
const { pay } = require('../controllers/payment.controller');

router.get('/',             verifyToken, booking.list);
router.post('/',            verifyToken, requireRole('rentee'), requireVerifiedId, booking.create);
router.patch('/:id/status', verifyToken, requireRole('renter', 'rentee'), booking.updateStatus);
router.post('/:id/pay',     verifyToken, requireRole('rentee'), pay);

module.exports = router;
