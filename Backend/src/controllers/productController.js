const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { uploadsDir } = require('../middleware/uploadMiddleware');

const SORT_SQL = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id DESC',
  price_desc: 'p.price DESC, p.id DESC',
  popular: 'sold_count DESC, p.created_at DESC',
};

function removeLocalImageIfExists(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const filePath = path.join(uploadsDir, path.basename(imagePath));
  if (fs.existsSync(filePath)) {
    fs.unlink(filePath, () => {});
  }
}

function parseProductPayload(body, existing = null) {
  const product_name = body.product_name !== undefined ? String(body.product_name).trim() : existing?.product_name;
  const description = body.description !== undefined ? String(body.description).trim() : (existing?.description || '');
  const price = body.price !== undefined ? Number(body.price) : Number(existing?.price);
  const stock_quantity =
    body.stock_quantity !== undefined ? Number(body.stock_quantity) : Number(existing?.stock_quantity);
  const category_id = body.category_id !== undefined ? Number(body.category_id) : Number(existing?.category_id);
  const is_featured =
    body.is_featured !== undefined
      ? body.is_featured === true || body.is_featured === 'true' || body.is_featured === '1' || body.is_featured === 1
      : Boolean(existing?.is_featured);

  if (!product_name) return { error: 'Product name is required.' };
  if (!Number.isFinite(price) || price < 0) return { error: 'Price must be a valid non-negative number.' };
  if (!Number.isInteger(stock_quantity) || stock_quantity < 0) {
    return { error: 'Stock quantity must be a non-negative whole number.' };
  }
  if (!Number.isInteger(category_id) || category_id <= 0) return { error: 'Valid category is required.' };

  return {
    data: { product_name, description, price, stock_quantity, category_id, is_featured },
  };
}

const PRODUCT_SELECT = `
  SELECT p.id, p.product_name, p.description, p.price, p.stock_quantity, p.image,
         p.is_featured, p.category_id, p.vendor_id, p.created_at,
         c.category_name,
         COALESCE(u.store_name, u.full_name, 'Marketplace Direct') AS vendor_store,
         u.full_name AS vendor_name,
         COALESCE(SUM(oi.quantity), 0) AS sold_count
  FROM products p
  INNER JOIN categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.vendor_id
  LEFT JOIN order_items oi ON oi.product_id = p.id
`;

async function getProducts(req, res) {
  const {
    search = '',
    category = '',
    vendor = '',
    mine = '',
    featured = '',
    sort = 'newest',
    page = '1',
    limit = '8',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 8));
  const offset = (pageNum - 1) * limitNum;

  const conditions = [];
  const params = [];

  if (search.trim()) {
    conditions.push('(p.product_name LIKE ? OR p.description LIKE ? OR u.store_name LIKE ?)');
    const pattern = `%${search.trim()}%`;
    params.push(pattern, pattern, pattern);
  }

  if (category && category !== 'all') {
    conditions.push('p.category_id = ?');
    params.push(Number(category));
  }

  if (vendor && vendor !== 'all') {
    conditions.push('p.vendor_id = ?');
    params.push(Number(vendor));
  }

  if (mine === 'true' && req.user) {
    conditions.push('p.vendor_id = ?');
    params.push(req.user.id);
  }

  if (featured === 'true' || featured === '1') {
    conditions.push('p.is_featured = TRUE');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = SORT_SQL[sort] || SORT_SQL.newest;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM products p
     LEFT JOIN users u ON u.id = p.vendor_id
     ${whereClause}`,
    params
  );

  const [rows] = await pool.query(
    `${PRODUCT_SELECT}
     ${whereClause}
     GROUP BY p.id
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, limitNum, offset]
  );

  res.json({
    products: rows,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
}

async function getProductById(req, res) {
  const [rows] = await pool.query(
    `${PRODUCT_SELECT}
     WHERE p.id = ?
     GROUP BY p.id`,
    [req.params.id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  res.json({ product: rows[0] });
}

async function getProductRecommendations(req, res) {
  const productId = Number(req.params.id);
  const [currentRows] = await pool.query('SELECT id, category_id FROM products WHERE id = ?', [productId]);
  if (currentRows.length === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  // Co-purchased items: products appearing in the same orders
  const [coPurchased] = await pool.query(
    `${PRODUCT_SELECT}
     WHERE p.id IN (
       SELECT oi2.product_id
       FROM order_items oi1
       INNER JOIN order_items oi2 ON oi1.order_id = oi2.order_id
       WHERE oi1.product_id = ? AND oi2.product_id != ?
     )
     GROUP BY p.id
     ORDER BY sold_count DESC
     LIMIT 4`,
    [productId, productId]
  );

  let recommendations = coPurchased;
  if (recommendations.length < 4) {
    const excludeIds = [productId, ...recommendations.map((r) => r.id)];
    const [sameCategory] = await pool.query(
      `${PRODUCT_SELECT}
       WHERE p.category_id = ? AND p.id NOT IN (?)
       GROUP BY p.id
       ORDER BY p.is_featured DESC, sold_count DESC
       LIMIT ?`,
      [currentRows[0].category_id, excludeIds, 4 - recommendations.length]
    );
    recommendations = [...recommendations, ...sameCategory];
  }

  res.json({
    recommendations,
    source: coPurchased.length > 0 ? 'Customers who bought this also bought' : 'Similar in this category',
  });
}

async function getPersonalizedRecommendations(req, res) {
  let categoryIds = [];
  let basis = 'Popular across Nigerian SMEs';

  if (req.user) {
    const [historyCats] = await pool.query(
      `SELECT DISTINCT p.category_id
       FROM products p
       WHERE p.id IN (
         SELECT oi.product_id
         FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         WHERE o.user_id = ?
         UNION
         SELECT ci.product_id
         FROM cart_items ci
         INNER JOIN carts c ON c.id = ci.cart_id
         WHERE c.user_id = ?
       )
       LIMIT 3`,
      [req.user.id, req.user.id]
    );
    categoryIds = historyCats.map((r) => r.category_id);
    if (categoryIds.length > 0) {
      basis = 'Picked from your cart and order history';
    }
  }

  let rows;
  if (categoryIds.length > 0) {
    [rows] = await pool.query(
      `${PRODUCT_SELECT}
       WHERE p.category_id IN (?) AND p.stock_quantity > 0
       GROUP BY p.id
       ORDER BY sold_count DESC, p.is_featured DESC
       LIMIT 4`,
      [categoryIds]
    );
  } else {
    [rows] = await pool.query(
      `${PRODUCT_SELECT}
       WHERE p.stock_quantity > 0
       GROUP BY p.id
       ORDER BY sold_count DESC, p.is_featured DESC, p.created_at DESC
       LIMIT 4`
    );
  }

  res.json({ recommendations: rows, basis });
}

async function createProduct(req, res) {
  const parsed = parseProductPayload(req.body);
  if (parsed.error) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(400).json({ message: parsed.error });
  }

  const { product_name, description, price, stock_quantity, category_id, is_featured } = parsed.data;
  const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [category_id]);
  if (catRows.length === 0) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(400).json({ message: 'Selected category does not exist.' });
  }

  const image = req.file
    ? `/uploads/${req.file.filename}`
    : (req.body.image ? String(req.body.image).trim() : null);

  const vendorId = req.user.role === 'vendor' ? req.user.id : (req.body.vendor_id ? Number(req.body.vendor_id) : req.user.id);

  const [result] = await pool.query(
    `INSERT INTO products (product_name, description, price, stock_quantity, image, is_featured, category_id, vendor_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [product_name, description, price, stock_quantity, image, is_featured, category_id, vendorId]
  );

  const [created] = await pool.query(
    `${PRODUCT_SELECT}
     WHERE p.id = ?
     GROUP BY p.id`,
    [result.insertId]
  );

  res.status(201).json({ message: 'Product created.', product: created[0] });
}

async function updateProduct(req, res) {
  const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (existingRows.length === 0) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(404).json({ message: 'Product not found.' });
  }

  const existing = existingRows[0];
  if (req.user.role === 'vendor' && existing.vendor_id !== req.user.id) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(403).json({ message: 'You can only edit your own store products.' });
  }

  const parsed = parseProductPayload(req.body, existing);
  if (parsed.error) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(400).json({ message: parsed.error });
  }

  const { product_name, description, price, stock_quantity, category_id, is_featured } = parsed.data;
  const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [category_id]);
  if (catRows.length === 0) {
    if (req.file) removeLocalImageIfExists(`/uploads/${req.file.filename}`);
    return res.status(400).json({ message: 'Selected category does not exist.' });
  }

  let image = existing.image;
  if (req.file) {
    image = `/uploads/${req.file.filename}`;
    removeLocalImageIfExists(existing.image);
  } else if (req.body.image !== undefined && String(req.body.image).trim() !== '') {
    image = String(req.body.image).trim();
  }

  await pool.query(
    `UPDATE products
     SET product_name = ?, description = ?, price = ?, stock_quantity = ?, image = ?, is_featured = ?, category_id = ?
     WHERE id = ?`,
    [product_name, description, price, stock_quantity, image, is_featured, category_id, req.params.id]
  );

  const [updated] = await pool.query(
    `${PRODUCT_SELECT}
     WHERE p.id = ?
     GROUP BY p.id`,
    [req.params.id]
  );

  res.json({ message: 'Product updated.', product: updated[0] });
}

async function deleteProduct(req, res) {
  const [existingRows] = await pool.query('SELECT id, image, vendor_id FROM products WHERE id = ?', [
    req.params.id,
  ]);
  if (existingRows.length === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  if (req.user.role === 'vendor' && existingRows[0].vendor_id !== req.user.id) {
    return res.status(403).json({ message: 'You can only delete your own store products.' });
  }

  try {
    await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    removeLocalImageIfExists(existingRows[0].image);
    res.json({ message: 'Product deleted.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        message: 'Cannot delete a product linked to existing orders. Set its stock to 0 instead.',
      });
    }
    throw error;
  }
}

module.exports = {
  getProducts,
  getProductById,
  getProductRecommendations,
  getPersonalizedRecommendations,
  createProduct,
  updateProduct,
  deleteProduct,
};
