'use strict';
const express = require('express');
const router = express.Router();
const { verifyToken, requireRole, requireAdmin } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  getChatSummary,
  list,
  create,
  addAttachments,
  updateStatus,
} = require('../controllers/dispute.controller');

router.get('/booking/:bookingId/chat-summary', verifyToken, requireRole('renter', 'rentee'), getChatSummary);
router.get('/', verifyToken, list);
router.post('/', verifyToken, requireRole('renter', 'rentee'), upload.disputeFiles, create);
router.post('/:id/attachments', verifyToken, requireRole('renter', 'rentee'), upload.disputeFiles, addAttachments);
router.patch('/:id/status', verifyToken, requireAdmin, updateStatus);

module.exports = router;
