const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { register, login, logout, me } = require('../controllers/auth.controller');

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', verifyToken, me);

module.exports = router;
