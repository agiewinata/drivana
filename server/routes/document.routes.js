const express = require('express');
const router = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  uploadDocument,
  getMyDocuments,
  listPendingDocuments,
  verifyDocument,
} = require('../controllers/document.controller');

// Static route first to avoid :id catching 'mine'
router.get('/mine', verifyToken, getMyDocuments);
router.get('/', verifyToken, requireAdmin, listPendingDocuments);
router.post('/', verifyToken, upload, uploadDocument);
router.patch('/:id/verify', verifyToken, requireAdmin, verifyDocument);

module.exports = router;
