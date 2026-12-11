const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// Wrap async handlers so errors reach the error handler (Express 4)
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function signToken(user) {
  return jwt.sign({ uid: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: '2h',
  });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.uid, email: payload.email };
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// ---------- Health ----------
// Liveness: is the process running?
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Readiness: can the app reach the database?
app.get('/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'db_unavailable' });
  }
});

// ---------- Auth ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email required' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [email.toLowerCase(), hash]
    );
    res.status(201).json({ token: signToken(rows[0]), user: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email already registered' });
    throw err;
  }
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password required' });
  }
  const { rows } = await pool.query(
    'SELECT id, email, password_hash FROM users WHERE email = $1',
    [email.toLowerCase()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  res.json({ token: signToken(user), user: { id: user.id, email: user.email } });
}));

// ---------- Products ----------
app.get('/api/products', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, description, price_cents, stock FROM products ORDER BY id'
  );
  res.json(rows);
}));

// ---------- Cart ----------
app.get('/api/cart', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.product_id, p.name, p.price_cents, c.quantity
       FROM cart_items c JOIN products p ON p.id = c.product_id
      WHERE c.user_id = $1 ORDER BY p.id`,
    [req.user.id]
  );
  const total_cents = rows.reduce((sum, r) => sum + r.price_cents * r.quantity, 0);
  res.json({ items: rows, total_cents });
}));

app.post('/api/cart', requireAuth, wrap(async (req, res) => {
  const { productId, quantity } = req.body || {};
  if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: 'productId and quantity (>=1) must be integers' });
  }
  try {
    await pool.query(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [req.user.id, productId, quantity]
    );
    res.status(201).json({ status: 'added' });
  } catch (err) {
    if (err.code === '23503') return res.status(404).json({ error: 'Product not found' });
    throw err;
  }
}));

app.delete('/api/cart/:productId', requireAuth, wrap(async (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId)) return res.status(400).json({ error: 'Invalid product id' });
  await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [
    req.user.id,
    productId,
  ]);
  res.json({ status: 'removed' });
}));

// ---------- Orders ----------
app.post('/api/orders', requireAuth, wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: items } = await client.query(
      `SELECT c.product_id, c.quantity, p.price_cents, p.stock
         FROM cart_items c JOIN products p ON p.id = c.product_id
        WHERE c.user_id = $1
        FOR UPDATE OF p`,
      [req.user.id]
    );
    if (items.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cart is empty' });
    }
    for (const it of items) {
      if (it.stock < it.quantity) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: `Insufficient stock for product ${it.product_id}` });
      }
    }
    const total = items.reduce((sum, it) => sum + it.price_cents * it.quantity, 0);
    const { rows: orderRows } = await client.query(
      'INSERT INTO orders (user_id, total_cents) VALUES ($1, $2) RETURNING id, total_cents, status, created_at',
      [req.user.id, total]
    );
    const order = orderRows[0];
    for (const it of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price_cents) VALUES ($1, $2, $3, $4)',
        [order.id, it.product_id, it.quantity, it.price_cents]
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
        it.quantity,
        it.product_id,
      ]);
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    await client.query('COMMIT');
    res.status(201).json(order);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

app.get('/api/orders', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, total_cents, status, created_at FROM orders WHERE user_id = $1 ORDER BY id DESC',
    [req.user.id]
  );
  res.json(rows);
}));

// ---------- Error handler ----------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;