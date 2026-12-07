const express = require('express');
const { getCategories, createCategory } = require('../controllers/categoryController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getCategories);
router.post('/', authenticate, requireAdmin, createCategory);

module.exports = router;
