const API = window.API_BASE || '';
let token = localStorage.getItem('token');
let userEmail = localStorage.getItem('email');

const $ = (id) => document.getElementById(id);

function money(cents) {
  return '₹' + (cents / 100).toFixed(2);
}

function say(text, isError) {
  const el = $('message');
  el.textContent = text;
  el.className = isError ? 'error' : 'ok';
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
  return data;
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

// ---------- Products ----------
async function loadProducts() {
  const box = $('products');
  box.replaceChildren();
  try {
    const products = await api('/api/products');
    for (const p of products) {
      const card = element('div', undefined, 'card');
      card.append(element('h3', p.name));
      card.append(element('p', p.description));
      card.append(element('div', money(p.price_cents), 'price'));
      card.append(element('div', 'In stock: ' + p.stock, 'stock'));
      const btn = element('button', 'Add to cart');
      btn.addEventListener('click', () => addToCart(p.id));
      card.append(btn);
      box.append(card);
    }
  } catch (err) {
    say('Could not load products: ' + err.message, true);
  }
}

// ---------- Auth ----------
function renderAuth() {
  const area = $('auth-area');
  area.replaceChildren();
  if (token) {
    area.append(element('span', userEmail + ' '));
    const out = element('button', 'Logout', 'secondary');
    out.addEventListener('click', logout);
    area.append(out);
  }
  $('login-section').hidden = !!token;
  $('cart-section').hidden = !token;
}

async function authenticate(kind) {
  try {
    const data = await api('/api/auth/' + kind, {
      method: 'POST',
      body: JSON.stringify({ email: $('email').value, password: $('password').value }),
    });
    token = data.token;
    userEmail = data.user.email;
    localStorage.setItem('token', token);
    localStorage.setItem('email', userEmail);
    $('password').value = '';
    say('Welcome, ' + userEmail, false);
    renderAuth();
    await refreshAccount();
  } catch (err) {
    say(err.message, true);
  }
}

function logout() {
  token = null;
  userEmail = null;
  localStorage.removeItem('token');
  localStorage.removeItem('email');
  renderAuth();
  say('Logged out', false);
}

// ---------- Cart and orders ----------
async function addToCart(productId) {
  if (!token) return say('Please log in first', true);
  try {
    await api('/api/cart', { method: 'POST', body: JSON.stringify({ productId, quantity: 1 }) });
    say('Added to cart', false);
    await loadCart();
  } catch (err) {
    say(err.message, true);
  }
}

async function loadCart() {
  const box = $('cart');
  box.replaceChildren();
  try {
    const cart = await api('/api/cart');
    if (cart.items.length === 0) {
      box.append(element('p', 'Cart is empty'));
      return;
    }
    for (const it of cart.items) {
      const line = element('div', undefined, 'cart-line');
      line.append(element('span', it.name + ' x ' + it.quantity));
      const rm = element('button', 'Remove', 'secondary');
      rm.addEventListener('click', async () => {
        await api('/api/cart/' + it.product_id, { method: 'DELETE' });
        loadCart();
      });
      line.append(rm);
      box.append(line);
    }
    box.append(element('div', 'Total: ' + money(cart.total_cents), 'cart-total'));
  } catch (err) {
    if (/token/i.test(err.message)) logout();
    else say(err.message, true);
  }
}

async function loadOrders() {
  const box = $('orders');
  box.replaceChildren();
  try {
    const orders = await api('/api/orders');
    if (orders.length === 0) box.append(element('p', 'No orders yet'));
    for (const o of orders) {
      const line = element('div', undefined, 'order-line');
      line.append(element('span', 'Order #' + o.id + ' (' + o.status + ')'));
      line.append(element('span', money(o.total_cents)));
      box.append(line);
    }
  } catch (err) {
    say(err.message, true);
  }
}

async function checkout() {
  try {
    const order = await api('/api/orders', { method: 'POST' });
    say('Order #' + order.id + ' placed: ' + money(order.total_cents), false);
    await refreshAccount();
    await loadProducts();
  } catch (err) {
    say(err.message, true);
  }
}

async function refreshAccount() {
  await loadCart();
  await loadOrders();
}

// ---------- Start ----------
$('login-btn').addEventListener('click', () => authenticate('login'));
$('register-btn').addEventListener('click', () => authenticate('register'));
$('checkout-btn').addEventListener('click', checkout);

renderAuth();
loadProducts();
if (token) refreshAccount();