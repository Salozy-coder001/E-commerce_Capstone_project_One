const pool = require('../config/db');
const { DELIVERY_ZONES, computeDeliveryInfo } = require('../config/deliveryZones');

const VALID_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

async function attachItemsToOrders(orders, vendorIdFilter = null) {
  if (orders.length === 0) return [];
  const orderIds = orders.map((o) => o.id);
  const [items] = await pool.query(
    `SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price,
            p.product_name, p.image, p.vendor_id,
            COALESCE(u.store_name, u.full_name, 'Marketplace Direct') AS vendor_store
     FROM order_items oi
     INNER JOIN products p ON p.id = oi.product_id
     LEFT JOIN users u ON u.id = p.vendor_id
     WHERE oi.order_id IN (?)`,
    [orderIds]
  );

  const itemsByOrder = new Map();
  for (const item of items) {
    if (vendorIdFilter && item.vendor_id !== vendorIdFilter) continue;
    if (!itemsByOrder.has(item.order_id)) {
      itemsByOrder.set(item.order_id, []);
    }
    itemsByOrder.get(item.order_id).push(item);
  }

  return orders.map((order) => {
    const orderItems = itemsByOrder.get(order.id) || [];
    const vendorSubtotal = orderItems.reduce(
      (sum, item) => sum + Number(item.unit_price) * Number(item.quantity),
      0
    );
    return {
      ...order,
      items: orderItems,
      vendor_subtotal: Number(vendorSubtotal.toFixed(2)),
    };
  });
}

function getDeliveryZones(_req, res) {
  const zones = DELIVERY_ZONES.map((z) => ({
    ...z,
    ...computeDeliveryInfo(z.city),
  }));
  res.json({ zones });
}

async function placeOrder(req, res) {
  const { shipping_address, phone = '', delivery_city = 'Lagos' } = req.body;
  if (!shipping_address || !shipping_address.trim()) {
    return res.status(400).json({ message: 'Shipping address is required.' });
  }

  const delivery = computeDeliveryInfo(delivery_city);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [cartRows] = await connection.query('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (cartRows.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    const cartId = cartRows[0].id;

    const [cartItems] = await connection.query(
      `SELECT ci.product_id, ci.quantity, p.product_name, p.price, p.stock_quantity
       FROM cart_items ci
       INNER JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = ?
       FOR UPDATE`,
      [cartId]
    );

    if (cartItems.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your cart is empty.' });
    }

    let itemsSubtotal = 0;
    for (const item of cartItems) {
      if (item.quantity > item.stock_quantity) {
        await connection.rollback();
        return res.status(400).json({
          message: `Insufficient stock for "${item.product_name}" (${item.stock_quantity} left).`,
        });
      }
      itemsSubtotal += Number(item.price) * item.quantity;
    }

    const totalAmount = Number((itemsSubtotal + delivery.fee).toFixed(2));
    const [orderResult] = await connection.query(
      `INSERT INTO orders
       (user_id, total_amount, delivery_city, delivery_fee, estimated_delivery_date, shipping_address, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        req.user.id,
        totalAmount,
        delivery.city,
        delivery.fee,
        delivery.estimatedDate,
        shipping_address.trim(),
        phone.trim(),
      ]
    );

    const orderId = orderResult.insertId;
    for (const item of cartItems) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.price]
      );
      await connection.query(
        'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    await connection.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    await connection.commit();

    const [orderRows] = await pool.query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [orderId]
    );
    const [createdOrder] = await attachItemsToOrders(orderRows);

    res.status(201).json({ message: 'Order placed successfully.', order: createdOrder });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getOrders(req, res) {
  if (req.user.role === 'admin') {
    const [orders] = await pool.query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       ORDER BY o.order_date DESC, o.id DESC`
    );
    return res.json({ orders: await attachItemsToOrders(orders) });
  }

  if (req.user.role === 'vendor') {
    const [orders] = await pool.query(
      `SELECT DISTINCT o.*, u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       INNER JOIN order_items oi ON oi.order_id = o.id
       INNER JOIN products p ON p.id = oi.product_id
       WHERE p.vendor_id = ?
       ORDER BY o.order_date DESC, o.id DESC`,
      [req.user.id]
    );
    return res.json({ orders: await attachItemsToOrders(orders, req.user.id) });
  }

  const [orders] = await pool.query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     WHERE o.user_id = ?
     ORDER BY o.order_date DESC, o.id DESC`,
    [req.user.id]
  );
  res.json({ orders: await attachItemsToOrders(orders) });
}

async function getOrderById(req, res) {
  const [rows] = await pool.query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
    [req.params.id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: 'Order not found.' });
  }

  const order = rows[0];
  if (req.user.role === 'customer' && order.user_id !== req.user.id) {
    return res.status(403).json({ message: 'You are not authorized to view this order.' });
  }

  const vendorFilter = req.user.role === 'vendor' ? req.user.id : null;
  const [orderWithItems] = await attachItemsToOrders([order], vendorFilter);
  if (req.user.role === 'vendor' && orderWithItems.items.length === 0) {
    return res.status(403).json({ message: 'No items from your store in this order.' });
  }

  res.json({ order: orderWithItems });
}

async function updateOrderStatus(req, res) {
  const { status } = req.body;
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      message: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}.`,
    });
  }

  if (req.user.role === 'vendor') {
    const [belongs] = await pool.query(
      `SELECT 1 FROM order_items oi
       INNER JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ? AND p.vendor_id = ?
       LIMIT 1`,
      [req.params.id, req.user.id]
    );
    if (belongs.length === 0) {
      return res.status(403).json({ message: 'You can only update orders containing your products.' });
    }
  }

  const [result] = await pool.query('UPDATE orders SET status = ? WHERE id = ?', [
    status,
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Order not found.' });
  }

  const [rows] = await pool.query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     INNER JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
    [req.params.id]
  );
  const vendorFilter = req.user.role === 'vendor' ? req.user.id : null;
  const [updated] = await attachItemsToOrders(rows, vendorFilter);
  res.json({ message: 'Order status updated.', order: updated });
}

async function getAdminSummary(req, res) {
  const isVendor = req.user.role === 'vendor';
  const vendorId = req.user.id;

  const [[counts]] = isVendor
    ? await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM products WHERE vendor_id = ?) AS totalProducts,
           (SELECT COUNT(DISTINCT oi.order_id)
            FROM order_items oi
            INNER JOIN products p ON p.id = oi.product_id
            WHERE p.vendor_id = ?) AS totalOrders,
           (SELECT COUNT(DISTINCT o.user_id)
            FROM orders o
            INNER JOIN order_items oi ON oi.order_id = o.id
            INNER JOIN products p ON p.id = oi.product_id
            WHERE p.vendor_id = ?) AS totalCustomers,
           (SELECT COALESCE(SUM(oi.quantity * oi.unit_price), 0)
            FROM order_items oi
            INNER JOIN products p ON p.id = oi.product_id
            WHERE p.vendor_id = ?) AS totalRevenue,
           (SELECT COUNT(*) FROM users WHERE role = 'vendor') AS totalVendors`,
        [vendorId, vendorId, vendorId, vendorId]
      )
    : await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM products) AS totalProducts,
           (SELECT COUNT(*) FROM orders) AS totalOrders,
           (SELECT COUNT(*) FROM users WHERE role = 'customer') AS totalCustomers,
           (SELECT COALESCE(SUM(total_amount), 0) FROM orders) AS totalRevenue,
           (SELECT COUNT(*) FROM users WHERE role = 'vendor') AS totalVendors`
      );

  const [ordersByStatus] = isVendor
    ? await pool.query(
        `SELECT o.status, COUNT(DISTINCT o.id) AS count,
                COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue
         FROM orders o
         INNER JOIN order_items oi ON oi.order_id = o.id
         INNER JOIN products p ON p.id = oi.product_id
         WHERE p.vendor_id = ?
         GROUP BY o.status`,
        [vendorId]
      )
    : await pool.query(
        `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS revenue
         FROM orders
         GROUP BY status`
      );

  const [dailyRevenue] = isVendor
    ? await pool.query(
        `SELECT DATE_FORMAT(o.order_date, '%b %d') AS day_label,
                DATE(o.order_date) AS day_date,
                COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
                COUNT(DISTINCT o.id) AS orders_count
         FROM orders o
         INNER JOIN order_items oi ON oi.order_id = o.id
         INNER JOIN products p ON p.id = oi.product_id
         WHERE p.vendor_id = ? AND o.order_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
         GROUP BY DATE(o.order_date), DATE_FORMAT(o.order_date, '%b %d')
         ORDER BY day_date ASC`,
        [vendorId]
      )
    : await pool.query(
        `SELECT DATE_FORMAT(order_date, '%b %d') AS day_label,
                DATE(order_date) AS day_date,
                COALESCE(SUM(total_amount), 0) AS revenue,
                COUNT(*) AS orders_count
         FROM orders
         WHERE order_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
         GROUP BY DATE(order_date), DATE_FORMAT(order_date, '%b %d')
         ORDER BY day_date ASC`
      );

  const [bestSellingProducts] = await pool.query(
    `SELECT p.id, p.product_name, p.image, p.price, c.category_name,
            COALESCE(u.store_name, u.full_name, 'Marketplace Direct') AS vendor_store,
            SUM(oi.quantity) AS units_sold,
            SUM(oi.quantity * oi.unit_price) AS revenue
     FROM order_items oi
     INNER JOIN products p ON p.id = oi.product_id
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN users u ON u.id = p.vendor_id
     ${isVendor ? 'WHERE p.vendor_id = ?' : ''}
     GROUP BY p.id
     ORDER BY units_sold DESC, revenue DESC
     LIMIT 5`,
    isVendor ? [vendorId] : []
  );

  const [topCustomers] = isVendor
    ? await pool.query(
        `SELECT u.id, u.full_name, u.email,
                COUNT(DISTINCT o.id) AS order_count,
                COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total_spent
         FROM orders o
         INNER JOIN users u ON u.id = o.user_id
         INNER JOIN order_items oi ON oi.order_id = o.id
         INNER JOIN products p ON p.id = oi.product_id
         WHERE p.vendor_id = ?
         GROUP BY u.id
         ORDER BY total_spent DESC
         LIMIT 5`,
        [vendorId]
      )
    : await pool.query(
        `SELECT u.id, u.full_name, u.email,
                COUNT(o.id) AS order_count,
                COALESCE(SUM(o.total_amount), 0) AS total_spent
         FROM orders o
         INNER JOIN users u ON u.id = o.user_id
         GROUP BY u.id
         ORDER BY total_spent DESC
         LIMIT 5`
      );

  // Inventory prediction: compute average daily sales over last 14 days to estimate days until stockout
  const [inventoryForecast] = await pool.query(
    `SELECT p.id, p.product_name, p.stock_quantity, c.category_name,
            COALESCE(SUM(CASE WHEN o.order_date >= DATE_SUB(NOW(), INTERVAL 14 DAY) THEN oi.quantity ELSE 0 END), 0) AS sold_last_14d
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN order_items oi ON oi.product_id = p.id
     LEFT JOIN orders o ON o.id = oi.order_id
     ${isVendor ? 'WHERE p.vendor_id = ?' : ''}
     GROUP BY p.id
     ORDER BY p.stock_quantity ASC, sold_last_14d DESC`,
    isVendor ? [vendorId] : []
  );

  const inventoryPredictions = inventoryForecast
    .map((item) => {
      const dailyRate = Number(item.sold_last_14d) / 14;
      const estimatedDaysLeft =
        item.stock_quantity === 0
          ? 0
          : dailyRate > 0
            ? Math.max(1, Math.round(item.stock_quantity / dailyRate))
            : null;
      return {
        ...item,
        sold_last_14d: Number(item.sold_last_14d),
        daily_sales_rate: Number(dailyRate.toFixed(2)),
        estimated_days_left: estimatedDaysLeft,
        needs_restock: item.stock_quantity <= 5 || (estimatedDaysLeft !== null && estimatedDaysLeft <= 14),
      };
    })
    .filter((item) => item.needs_restock)
    .slice(0, 6);

  res.json({
    summary: {
      totalProducts: Number(counts.totalProducts),
      totalOrders: Number(counts.totalOrders),
      totalCustomers: Number(counts.totalCustomers),
      totalRevenue: Number(counts.totalRevenue),
      totalVendors: Number(counts.totalVendors),
    },
    ordersByStatus,
    dailyRevenue,
    bestSellingProducts,
    topCustomers,
    inventoryPredictions,
  });
}

module.exports = {
  getDeliveryZones,
  placeOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getAdminSummary,
};
