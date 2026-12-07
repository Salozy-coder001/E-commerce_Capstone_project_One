const express = require('express');
const { register, login, getProfile, getVendors } = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/profile', authenticate, getProfile);
router.get('/vendors', getVendors);

module.exports = router;
