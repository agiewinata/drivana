const express = require('express');
const router = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');
const payment = require('../controllers/payment.controller');

router.get('/',           verifyToken, requireAdmin, payment.list);
router.patch('/:id/release', verifyToken, requireAdmin, payment.release);

module.exports = router;
