const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function initAndSeed() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    allowPublicKeyRetrieval: true,
    multipleStatements: true,
  });

  try {
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    const dbName = process.env.DB_NAME || 'mini_ecommerce';
    const adjustedSql = schemaSql.replace(/mini_ecommerce/g, dbName);
    await connection.query(adjustedSql);
    await connection.changeUser({ database: dbName });

    // Seed demo accounts (admin, 2 Nigerian SME vendors, 1 customer)
    const adminPassword = await bcrypt.hash('Admin123!', 10);
    const vendorPassword = await bcrypt.hash('Vendor123!', 10);
    const customerPassword = await bcrypt.hash('Customer123!', 10);

    await connection.query(
      `INSERT IGNORE INTO users (full_name, email, password, role, store_name, store_description) VALUES
       ('Marketplace Admin', 'admin@tech4youth.com', ?, 'admin', 'NaijaMarket HQ', 'Platform administrator and marketplace supervisor.'),
       ('Chinedu Okafor', 'vendor1@tech4youth.com', ?, 'vendor', 'Zuri Tech Hub', 'Affordable laptops, accessories, and developer gadgets in Enugu.'),
       ('Amina Bello', 'vendor2@tech4youth.com', ?, 'vendor', 'Lagos Style & Craft', 'Curated Nigerian fashion, handcrafted bags, books, and skincare.'),
       ('Ada Lovelace', 'customer@tech4youth.com', ?, 'customer', NULL, NULL)`,
      [adminPassword, vendorPassword, vendorPassword, customerPassword]
    );

    const [users] = await connection.query('SELECT id, email FROM users');
    const userMap = Object.fromEntries(users.map((u) => [u.email, u.id]));

    const vendor1Id = userMap['vendor1@tech4youth.com'];
    const vendor2Id = userMap['vendor2@tech4youth.com'];
    const customerId = userMap['customer@tech4youth.com'];

    // Ensure carts exist for customer/demo accounts
    for (const uid of [customerId, vendor1Id, vendor2Id]) {
      if (uid) {
        await connection.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [uid]);
      }
    }

    // Seed categories
    const defaultCategories = ['Electronics', 'Fashion', 'Books', 'Beauty'];
    for (const name of defaultCategories) {
      await connection.query('INSERT IGNORE INTO categories (category_name) VALUES (?)', [name]);
    }

    const [categories] = await connection.query('SELECT id, category_name FROM categories');
    const categoryMap = Object.fromEntries(categories.map((c) => [c.category_name, c.id]));

    // Seed Nigerian SME products with Naira (NGN) prices
    const [[{ count }]] = await connection.query('SELECT COUNT(*) AS count FROM products');
    if (count === 0) {
      const sampleProducts = [
        [
          'ProBook 14 Developer Laptop (16GB RAM)',
          'Reliable 14-inch business and programming laptop with 512GB SSD, 16GB RAM, and long battery life for coding and remote work.',
          365000,
          9,
          'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80',
          true,
          categoryMap['Electronics'],
          vendor1Id,
        ],
        [
          'Wireless Noise-Canceling Headphones',
          'Over-ear Bluetooth 5.3 headphones with 35-hour battery life, crisp studio sound, and fast USB-C charging.',
          68000,
          14,
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
          true,
          categoryMap['Electronics'],
          vendor1Id,
        ],
        [
          'Ergonomic Wireless Mouse',
          'Silent-click 2.4GHz and Bluetooth rechargeable wireless mouse ideal for programming and office workflows.',
          18500,
          5,
          'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80',
          false,
          categoryMap['Electronics'],
          vendor1Id,
        ],
        [
          'Mechanical Compact Keyboard',
          'Hot-swappable 75% mechanical keyboard with tactile switches and warm white backlighting.',
          54000,
          12,
          'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80',
          false,
          categoryMap['Electronics'],
          vendor1Id,
        ],
        [
          'Handcrafted Leather Laptop Backpack',
          'Water-resistant Nigerian-crafted commuter backpack with padded 15-inch laptop sleeve and organized pockets.',
          45000,
          16,
          'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
          true,
          categoryMap['Fashion'],
          vendor2Id,
        ],
        [
          'Adire Fusion Casual Jacket',
          'Contemporary tailored cotton jacket combining modern streetwear fit with artisanal indigo patterns.',
          38000,
          22,
          'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80',
          false,
          categoryMap['Fashion'],
          vendor2Id,
        ],
        [
          'Full-Stack JavaScript & SQL Handbook',
          'Practical guide covering Node.js, Express REST APIs, relational MySQL design, and React architecture.',
          22000,
          30,
          'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
          true,
          categoryMap['Books'],
          vendor2Id,
        ],
        [
          'Shea & Botanical Glow Serum',
          'Lightweight vitamin C and natural botanical facial serum formulated for daily hydration.',
          16500,
          4,
          'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80',
          false,
          categoryMap['Beauty'],
          vendor2Id,
        ],
      ];

      await connection.query(
        `INSERT INTO products
         (product_name, description, price, stock_quantity, image, is_featured, category_id, vendor_id)
         VALUES ?`,
        [sampleProducts]
      );
    }

    // Seed sample historical orders so Analytics & Inventory Prediction show rich insights on first run
    const [[{ orderCount }]] = await connection.query('SELECT COUNT(*) AS orderCount FROM orders');
    if (orderCount === 0 && customerId) {
      const [prods] = await connection.query('SELECT id, product_name, price FROM products');
      const prodByName = Object.fromEntries(prods.map((p) => [p.product_name, p]));

      const laptop = prodByName['ProBook 14 Developer Laptop (16GB RAM)'];
      const mouse = prodByName['Ergonomic Wireless Mouse'];
      const backpack = prodByName['Handcrafted Leather Laptop Backpack'];
      const serum = prodByName['Shea & Botanical Glow Serum'];

      if (laptop && mouse && backpack && serum) {
        const [o1] = await connection.query(
          `INSERT INTO orders (user_id, total_amount, delivery_city, delivery_fee, estimated_delivery_date, shipping_address, phone, status, order_date)
           VALUES (?, ?, 'Lagos', 2500, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '14 Admiralty Way, Lekki Phase 1', '+234 803 000 1111', 'delivered', DATE_SUB(NOW(), INTERVAL 4 DAY))`,
          [customerId, Number(laptop.price) + Number(mouse.price) * 2 + 2500]
        );
        await connection.query(
          'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
          [o1.insertId, laptop.id, 1, laptop.price, o1.insertId, mouse.id, 2, mouse.price]
        );

        const [o2] = await connection.query(
          `INSERT INTO orders (user_id, total_amount, delivery_city, delivery_fee, estimated_delivery_date, shipping_address, phone, status, order_date)
           VALUES (?, ?, 'Enugu', 1500, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '294 Ogui New Layout, Enugu', '+234 806 000 2222', 'processing', DATE_SUB(NOW(), INTERVAL 1 DAY))`,
          [customerId, Number(backpack.price) + Number(serum.price) * 3 + 1500]
        );
        await connection.query(
          'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
          [o2.insertId, backpack.id, 1, backpack.price, o2.insertId, serum.id, 3, serum.price]
        );
      }
    }

    console.log('Multi-vendor Nigerian SME marketplace schema & seed data ready!');
  } finally {
    await connection.end();
  }
}

initAndSeed().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
