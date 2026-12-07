const pool = require('../config/db');

async function getCategories(_req, res) {
  const [rows] = await pool.query(
    `SELECT c.id, c.category_name, c.created_at, COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.category_name ASC`
  );
  res.json({ categories: rows });
}

async function createCategory(req, res) {
  const { category_name } = req.body;
  if (!category_name || !category_name.trim()) {
    return res.status(400).json({ message: 'Category name is required.' });
  }

  const trimmed = category_name.trim();
  const [existing] = await pool.query(
    'SELECT id FROM categories WHERE LOWER(category_name) = LOWER(?)',
    [trimmed]
  );
  if (existing.length > 0) {
    return res.status(409).json({ message: 'Category already exists.' });
  }

  const [result] = await pool.query(
    'INSERT INTO categories (category_name) VALUES (?)',
    [trimmed]
  );

  res.status(201).json({
    message: 'Category created.',
    category: { id: result.insertId, category_name: trimmed },
  });
}

module.exports = { getCategories, createCategory };
