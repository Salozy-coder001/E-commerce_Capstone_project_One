const express = require('express');
const {
  getDeliveryZones,
  placeOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getAdminSummary,
} = require('../controllers/orderController');
const { authenticate, requireSellerOrAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/delivery-zones', getDeliveryZones);

router.use(authenticate);
router.get('/admin/summary', requireSellerOrAdmin, getAdminSummary);
router.put('/status/:id', requireSellerOrAdmin, updateOrderStatus);
router.post('/', placeOrder);
router.get('/', getOrders);
router.get('/:id', getOrderById);

module.exports = router;
