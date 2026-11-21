'use strict';
const express = require('express');
const router = express.Router({ mergeParams: true });
const { verifyToken } = require('../middleware/auth');
const { listMessages, createMessage } = require('../controllers/message.controller');

router.get('/bookings/:id/messages', verifyToken, listMessages);
router.post('/bookings/:id/messages', verifyToken, createMessage);

module.exports = router;
