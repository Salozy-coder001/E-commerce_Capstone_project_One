const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { getJwtSecret } = require('../middleware/authMiddleware');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function register(req, res) {
  const { full_name, email, password, role = 'customer', store_name = '', store_description = '' } = req.body;

  if (!full_name || !full_name.trim() || !email || !email.trim() || !password) {
    return res.status(400).json({ message: 'Full name, email, and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
  }

  // Only customer or vendor can be self-selected at registration
  const assignedRole = role === 'vendor' ? 'vendor' : 'customer';
  if (assignedRole === 'vendor' && !store_name.trim()) {
    return res.status(400).json({ message: 'Store name is required when registering as a vendor.' });
  }

  const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing.length > 0) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const cleanStoreName = assignedRole === 'vendor' ? store_name.trim() : null;
  const cleanStoreDesc = assignedRole === 'vendor' ? store_description.trim() : null;

  const [result] = await pool.query(
    'INSERT INTO users (full_name, email, password, role, store_name, store_description) VALUES (?, ?, ?, ?, ?, ?)',
    [full_name.trim(), normalizedEmail, hashedPassword, assignedRole, cleanStoreName, cleanStoreDesc]
  );

  await pool.query('INSERT INTO carts (user_id) VALUES (?)', [result.insertId]);

  const user = {
    id: result.insertId,
    full_name: full_name.trim(),
    email: normalizedEmail,
    role: assignedRole,
    store_name: cleanStoreName,
    store_description: cleanStoreDesc,
  };

  const token = signToken(user);
  res.status(201).json({
    message: 'Registration successful.',
    token,
    user,
  });
}

async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const [rows] = await pool.query(
    'SELECT id, full_name, email, password, role, store_name, store_description, created_at FROM users WHERE email = ?',
    [normalizedEmail]
  );

  if (rows.length === 0) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const userRow = rows[0];
  const isMatch = await bcrypt.compare(password, userRow.password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const user = {
    id: userRow.id,
    full_name: userRow.full_name,
    email: userRow.email,
    role: userRow.role,
    store_name: userRow.store_name,
    store_description: userRow.store_description,
    created_at: userRow.created_at,
  };

  const token = signToken(user);
  res.json({
    message: 'Login successful.',
    token,
    user,
  });
}

async function getProfile(req, res) {
  res.json({ user: req.user });
}

async function getVendors(_req, res) {
  const [vendors] = await pool.query(
    `SELECT u.id, u.full_name, u.store_name, u.store_description, u.created_at,
            COUNT(p.id) AS product_count
     FROM users u
     LEFT JOIN products p ON p.vendor_id = u.id
     WHERE u.role = 'vendor'
     GROUP BY u.id
     ORDER BY product_count DESC, u.store_name ASC`
  );
  res.json({ vendors });
}

module.exports = { register, login, getProfile, getVendors };
