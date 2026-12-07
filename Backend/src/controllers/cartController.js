const pool = require('../config/db');

async function getOrCreateCartId(userId) {
  const [rows] = await pool.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
  if (rows.length > 0) return rows[0].id;

  const [result] = await pool.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
  return result.insertId;
}

async function fetchCartPayload(userId) {
  const cartId = await getOrCreateCartId(userId);
  const [items] = await pool.query(
    `SELECT ci.id, ci.product_id, ci.quantity,
            p.product_name, p.price, p.stock_quantity, p.image, c.category_name,
            (ci.quantity * p.price) AS subtotal
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id
     INNER JOIN categories c ON c.id = p.category_id
     WHERE ci.cart_id = ?
     ORDER BY ci.id DESC`,
    [cartId]
  );

  const totalAmount = items.reduce((sum, item) => sum + Number(item.subtotal), 0);
  const totalItems = items.reduce((sum, item) => sum + Number(item.quantity), 0);

  return {
    cartId,
    items,
    totalAmount: Number(totalAmount.toFixed(2)),
    totalItems,
  };
}

async function getCart(req, res) {
  const cart = await fetchCartPayload(req.user.id);
  res.json(cart);
}

async function addToCart(req, res) {
  const productId = Number(req.body.product_id);
  const quantity = Math.max(1, parseInt(req.body.quantity, 10) || 1);

  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ message: 'Valid product_id is required.' });
  }

  const [products] = await pool.query(
    'SELECT id, product_name, stock_quantity FROM products WHERE id = ?',
    [productId]
  );
  if (products.length === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  const product = products[0];
  const cartId = await getOrCreateCartId(req.user.id);
  const [existing] = await pool.query(
    'SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?',
    [cartId, productId]
  );

  const nextQuantity = existing.length > 0 ? existing[0].quantity + quantity : quantity;
  if (nextQuantity > product.stock_quantity) {
    return res.status(400).json({
      message: `Only ${product.stock_quantity} unit(s) of "${product.product_name}" available in stock.`,
    });
  }

  if (existing.length > 0) {
    await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [nextQuantity, existing[0].id]);
  } else {
    await pool.query(
      'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
      [cartId, productId, quantity]
    );
  }

  const cart = await fetchCartPayload(req.user.id);
  res.status(201).json({ message: 'Added to cart.', ...cart });
}

async function updateCartItem(req, res) {
  const quantity = parseInt(req.body.quantity, 10);
  if (Number.isNaN(quantity)) {
    return res.status(400).json({ message: 'Valid quantity is required.' });
  }

  const cartId = await getOrCreateCartId(req.user.id);
  const [rows] = await pool.query(
    `SELECT ci.id, p.product_name, p.stock_quantity
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id
     WHERE ci.id = ? AND ci.cart_id = ?`,
    [req.params.id, cartId]
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: 'Cart item not found.' });
  }

  if (quantity <= 0) {
    await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [req.params.id, cartId]);
  } else {
    if (quantity > rows[0].stock_quantity) {
      return res.status(400).json({
        message: `Only ${rows[0].stock_quantity} unit(s) of "${rows[0].product_name}" available.`,
      });
    }
    await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?', [
      quantity,
      req.params.id,
      cartId,
    ]);
  }

  const cart = await fetchCartPayload(req.user.id);
  res.json({ message: 'Cart updated.', ...cart });
}

async function removeCartItem(req, res) {
  const cartId = await getOrCreateCartId(req.user.id);
  const [result] = await pool.query(
    'DELETE FROM cart_items WHERE id = ? AND cart_id = ?',
    [req.params.id, cartId]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Cart item not found.' });
  }

  const cart = await fetchCartPayload(req.user.id);
  res.json({ message: 'Item removed from cart.', ...cart });
}

module.exports = { getCart, addToCart, updateCartItem, removeCartItem };
