const express = require('express');
const { recommendProducts } = require('../controllers/assistantController');

const router = express.Router();

router.post('/recommend', recommendProducts);

module.exports = router;
