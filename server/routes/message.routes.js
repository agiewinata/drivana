'use strict';
const express = require('express');
const router = express.Router({ mergeParams: true });
const { verifyToken } = require('../middleware/auth');
const { listMessages, createMessage } = require('../controllers/message.controller');
const {
  searchUsers,
  getUnreadCount,
  listConversations,
  getThread,
  sendDirectMessage,
} = require('../controllers/dm.controller');

router.get('/bookings/:id/messages', verifyToken, listMessages);
router.post('/bookings/:id/messages', verifyToken, createMessage);

router.get('/messages/users', verifyToken, searchUsers);
router.get('/messages/unread-count', verifyToken, getUnreadCount);
router.get('/messages/conversations', verifyToken, listConversations);
router.get('/messages/with/:userId', verifyToken, getThread);
router.post('/messages/with/:userId', verifyToken, sendDirectMessage);

module.exports = router;
