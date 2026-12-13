// Set config BEFORE loading the app (db.js reads these at load time)
process.env.JWT_SECRET = 'test-secret';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '1'; // nothing listens here, so the DB is "down" for the readiness test
process.env.DB_PASSWORD = 'unused';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

function post(path, body, headers = {}) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

test('GET /health returns ok', async () => {
  const res = await fetch(base + '/health');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: 'ok' });
});

test('GET /ready returns 503 when the database is unreachable', async () => {
  const res = await fetch(base + '/ready');
  assert.strictEqual(res.status, 503);
  assert.deepStrictEqual(await res.json(), { status: 'db_unavailable' });
});

test('GET /api/cart without a token returns 401', async () => {
  const res = await fetch(base + '/api/cart');
  assert.strictEqual(res.status, 401);
});

test('GET /api/cart with a garbage token returns 401', async () => {
  const res = await fetch(base + '/api/cart', {
    headers: { Authorization: 'Bearer not-a-real-token' },
  });
  assert.strictEqual(res.status, 401);
});

test('POST /api/auth/register rejects an invalid email', async () => {
  const res = await post('/api/auth/register', { email: 'nope', password: 'Passw0rd123' });
  assert.strictEqual(res.status, 400);
});

test('POST /api/auth/register rejects a short password', async () => {
  const res = await post('/api/auth/register', { email: 'a@b.com', password: 'short' });
  assert.strictEqual(res.status, 400);
});

test('POST /api/auth/login rejects missing fields', async () => {
  const res = await post('/api/auth/login', {});
  assert.strictEqual(res.status, 400);
});

test('POST /api/cart rejects a bad body for an authenticated user', async () => {
  const token = jwt.sign({ uid: 1, email: 'a@b.com' }, process.env.JWT_SECRET);
  const res = await post(
    '/api/cart',
    { productId: 'abc', quantity: 0 },
    { Authorization: `Bearer ${token}` }
  );
  assert.strictEqual(res.status, 400);
});
