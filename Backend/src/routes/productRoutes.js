const express = require('express');
const {
  getProducts,
  getProductById,
  getProductRecommendations,
  getPersonalizedRecommendations,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { authenticate, optionalAuth, requireSellerOrAdmin } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/recommended', optionalAuth, getPersonalizedRecommendations);
router.get('/', optionalAuth, getProducts);
router.get('/:id/recommendations', getProductRecommendations);
router.get('/:id', getProductById);
router.post('/', authenticate, requireSellerOrAdmin, upload.single('image'), createProduct);
router.put('/:id', authenticate, requireSellerOrAdmin, upload.single('image'), updateProduct);
router.delete('/:id', authenticate, requireSellerOrAdmin, deleteProduct);

module.exports = router;
