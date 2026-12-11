const fs = require('fs');
const path = require('path');
const app = require('./app');
const pool = require('./db');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Refusing to start.');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SEED_PRODUCTS = [
  ['Wireless Mouse', 'Ergonomic 2.4GHz wireless mouse', 1999, 50],
  ['Mechanical Keyboard', 'Tactile switches, USB-C', 5999, 30],
  ['USB-C Hub', '7-in-1 hub with HDMI and card reader', 3499, 40],
  ['Laptop Stand', 'Adjustable aluminium stand', 2499, 25],
  ['Webcam 1080p', 'Full HD webcam with microphone', 4499, 20],
  ['Noise-Cancelling Headphones', 'Over-ear, 30h battery', 8999, 15],
];

async function initDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM products');
  if (rows[0].n === 0) {
    for (const [name, description, price, stock] of SEED_PRODUCTS) {
      await pool.query(
        'INSERT INTO products (name, description, price_cents, stock) VALUES ($1, $2, $3, $4)',
        [name, description, price, stock]
      );
    }
    console.log('Seeded products');
  }
}

async function start() {
  // Retry: in Docker/Kubernetes the database may start after the app
  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      await initDatabase();
      break;
    } catch (err) {
      console.error(`Database not ready (attempt ${attempt}/15): ${err.message}`);
      if (attempt === 15) process.exit(1);
      await sleep(2000);
    }
  }
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log(`ShopSphere API listening on ${port}`));
}

start();