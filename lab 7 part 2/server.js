/**
 * Lab 7 Part 2: Ecommerce Persistent REST API Server
 * Built with Node.js core 'node:http' and 'node:fs/promises' for data persistence.
 * Based on Lab 3 Ecommerce Store ("Chord Masters").
 * 
 * Persistent Modules:
 * - Products API (/api/products)
 * - Cart API (/api/cart)
 * - Users / Auth API (/api/auth & /api/users)
 * - Orders / Checkout API (/api/orders & /api/checkout)
 */

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { initStorage, readCollection, writeCollection } = require('./storage');

const PORT = 3003;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

async function serveStaticFile(res, pathname) {
  let relativePath = pathname === '/' ? 'index.html' : pathname;
  // Prevent directory traversal
  const safePath = path.normalize(relativePath).replace(/^(\.\.[\/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  try {
    const stat = await fs.stat(filePath);
    let finalPath = filePath;
    if (stat.isDirectory()) {
      finalPath = path.join(filePath, 'index.html');
    }
    const ext = path.extname(finalPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const content = await fs.readFile(finalPath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(content);
    return true;
  } catch (err) {
    return false;
  }
}

// Helper to parse incoming JSON request body
function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', err => reject(err));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;
  const method = req.method;

  // Unified Response Helper
  const reply = (code, body) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end(JSON.stringify(body, null, 2));
  };

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // API Directory / Documentation Endpoint
  if (pathname === '/api') {
    return reply(200, {
      name: 'Chord Masters Ecommerce API',
      version: '1.0.0',
      persistence: 'File-backed JSON (node:fs/promises)',
      endpoints: {
        products: '/api/products',
        cart: '/api/cart',
        users: '/api/users',
        auth: ['/api/auth/signup', '/api/auth/login'],
        orders: '/api/orders',
        checkout: '/api/checkout'
      }
    });
  }

  // Serve Frontend Static Files from public/ (HTML, CSS, JS, Images)
  if (!pathname.startsWith('/api')) {
    const served = await serveStaticFile(res, pathname);
    if (served) return;
  }

  try {
    // -------------------------------------------------------------
    // 1. PRODUCTS ENDPOINTS (CRUD + Search & Filter)
    // -------------------------------------------------------------
    if (pathname.startsWith('/api/products')) {
      const parts = pathname.split('/').filter(Boolean); // ['api', 'products', ':id'?]
      const productId = parts[2] ? parseInt(parts[2], 10) : null;
      let products = await readCollection('products');

      // GET /api/products (supports ?category=Electric&search=strat)
      if (method === 'GET' && !productId) {
        const categoryParam = url.searchParams.get('category');
        const searchParam = url.searchParams.get('search');

        let filtered = products;
        if (categoryParam) {
          filtered = filtered.filter(p => p.category.toLowerCase() === categoryParam.toLowerCase());
        }
        if (searchParam) {
          const q = searchParam.toLowerCase();
          filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
        }

        return reply(200, { success: true, count: filtered.length, data: filtered });
      }

      // GET /api/products/:id
      if (method === 'GET' && productId) {
        const product = products.find(p => p.id === productId);
        if (!product) return reply(404, { success: false, error: 'Product not found' });
        return reply(200, { success: true, data: product });
      }

      // POST /api/products (Add instrument)
      if (method === 'POST') {
        const body = await getRequestBody(req);
        if (!body.name || body.price === undefined || !body.category) {
          return reply(400, { success: false, error: 'name, price, and category are required' });
        }

        const newProduct = {
          id: products.length > 0 ? Math.max(...products.map(p => p.id)) + 1 : 1,
          name: body.name,
          price: parseFloat(body.price),
          category: body.category,
          description: body.description || '',
          inStock: body.inStock !== undefined ? Boolean(body.inStock) : true,
          stock: body.stock !== undefined ? parseInt(body.stock, 10) : 10
        };

        products.push(newProduct);
        await writeCollection('products', products); // Persistent save to disk
        return reply(201, { success: true, message: 'Product created and persisted to disk', data: newProduct });
      }

      // PUT /api/products/:id (Update product)
      if (method === 'PUT' && productId) {
        const index = products.findIndex(p => p.id === productId);
        if (index === -1) return reply(404, { success: false, error: 'Product not found' });

        const body = await getRequestBody(req);
        if (body.price !== undefined) body.price = parseFloat(body.price);
        if (body.stock !== undefined) body.stock = parseInt(body.stock, 10);

        products[index] = { ...products[index], ...body, id: productId };
        await writeCollection('products', products); // Persistent save
        return reply(200, { success: true, message: 'Product updated', data: products[index] });
      }

      // DELETE /api/products/:id
      if (method === 'DELETE' && productId) {
        const index = products.findIndex(p => p.id === productId);
        if (index === -1) return reply(404, { success: false, error: 'Product not found' });

        const deleted = products.splice(index, 1)[0];
        await writeCollection('products', products); // Persistent save
        return reply(200, { success: true, message: 'Product deleted', data: deleted });
      }
    }

    // -------------------------------------------------------------
    // 2. CART ENDPOINTS (Persistent Cart)
    // -------------------------------------------------------------
    if (pathname.startsWith('/api/cart')) {
      const parts = pathname.split('/').filter(Boolean); // ['api', 'cart', ':id'?]
      const cartItemId = parts[2] ? parseInt(parts[2], 10) : null;
      let cart = await readCollection('cart');
      const products = await readCollection('products');

      // GET /api/cart - Read persistent cart and calculate totals
      if (method === 'GET') {
        const enrichedItems = cart.map(item => {
          const product = products.find(p => p.id === item.productId);
          const price = product ? product.price : 0;
          return {
            ...item,
            product: product || null,
            subtotal: parseFloat((price * item.quantity).toFixed(2))
          };
        });

        const grandTotal = enrichedItems.reduce((sum, item) => sum + item.subtotal, 0);

        return reply(200, {
          success: true,
          itemCount: enrichedItems.reduce((acc, it) => acc + it.quantity, 0),
          grandTotal: parseFloat(grandTotal.toFixed(2)),
          data: enrichedItems
        });
      }

      // POST /api/cart - Add item to cart
      if (method === 'POST') {
        const body = await getRequestBody(req);
        const productId = parseInt(body.productId, 10);
        const quantity = parseInt(body.quantity || 1, 10);

        if (!productId || quantity <= 0) {
          return reply(400, { success: false, error: 'Valid productId and positive quantity are required' });
        }

        const product = products.find(p => p.id === productId);
        if (!product) return reply(404, { success: false, error: 'Product not found' });

        // If item exists in cart, update quantity
        const existingIndex = cart.findIndex(c => c.productId === productId);
        if (existingIndex !== -1) {
          cart[existingIndex].quantity += quantity;
        } else {
          const newCartItem = {
            id: cart.length > 0 ? Math.max(...cart.map(c => c.id)) + 1 : 1,
            productId: productId,
            quantity: quantity,
            addedAt: new Date().toISOString()
          };
          cart.push(newCartItem);
        }

        await writeCollection('cart', cart); // Persistent save
        return reply(201, { success: true, message: 'Item added to persistent cart', cart });
      }

      // PUT /api/cart/:id - Update item quantity
      if (method === 'PUT' && cartItemId) {
        const index = cart.findIndex(c => c.id === cartItemId);
        if (index === -1) return reply(404, { success: false, error: 'Cart item not found' });

        const body = await getRequestBody(req);
        const quantity = parseInt(body.quantity, 10);
        if (isNaN(quantity) || quantity <= 0) {
          return reply(400, { success: false, error: 'Positive quantity required' });
        }

        cart[index].quantity = quantity;
        await writeCollection('cart', cart); // Persistent save
        return reply(200, { success: true, message: 'Cart item updated', data: cart[index] });
      }

      // DELETE /api/cart/:id - Remove single item
      if (method === 'DELETE' && cartItemId) {
        const index = cart.findIndex(c => c.id === cartItemId);
        if (index === -1) return reply(404, { success: false, error: 'Cart item not found' });

        const deleted = cart.splice(index, 1)[0];
        await writeCollection('cart', cart); // Persistent save
        return reply(200, { success: true, message: 'Item removed from cart', data: deleted });
      }

      // DELETE /api/cart - Clear entire cart
      if (method === 'DELETE' && !cartItemId) {
        cart = [];
        await writeCollection('cart', cart); // Persistent save
        return reply(200, { success: true, message: 'Cart cleared successfully' });
      }
    }

    // -------------------------------------------------------------
    // 3. USERS & AUTH ENDPOINTS (Persistent Accounts)
    // -------------------------------------------------------------
    if (pathname.startsWith('/api/auth') || pathname.startsWith('/api/users')) {
      let users = await readCollection('users');

      // POST /api/auth/signup or /api/users/signup
      if (method === 'POST' && (pathname === '/api/auth/signup' || pathname === '/api/users/signup')) {
        const body = await getRequestBody(req);
        if (!body.name || !body.email || !body.password) {
          return reply(400, { success: false, error: 'name, email, and password are required' });
        }

        const existing = users.find(u => u.email.toLowerCase() === body.email.toLowerCase());
        if (existing) {
          return reply(409, { success: false, error: 'An account with this email already exists' });
        }

        const newUser = {
          id: users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 : 1,
          name: body.name,
          email: body.email.toLowerCase(),
          password: body.password, // In real world hash this
          role: 'customer',
          createdAt: new Date().toISOString()
        };

        users.push(newUser);
        await writeCollection('users', users); // Persist to disk

        const { password, ...safeUser } = newUser;
        return reply(201, { success: true, message: 'User registered successfully', data: safeUser });
      }

      // POST /api/auth/login or /api/users/login
      if (method === 'POST' && (pathname === '/api/auth/login' || pathname === '/api/users/login')) {
        const body = await getRequestBody(req);
        if (!body.email || !body.password) {
          return reply(400, { success: false, error: 'email and password are required' });
        }

        const user = users.find(u => u.email.toLowerCase() === body.email.toLowerCase() && u.password === body.password);
        if (!user) {
          return reply(401, { success: false, error: 'Invalid email or password' });
        }

        const { password, ...safeUser } = user;
        return reply(200, {
          success: true,
          message: 'Login successful',
          token: `fake-jwt-token-user-${user.id}`,
          data: safeUser
        });
      }

      // GET /api/users
      if (method === 'GET' && pathname === '/api/users') {
        const safeUsers = users.map(({ password, ...u }) => u);
        return reply(200, { success: true, count: safeUsers.length, data: safeUsers });
      }
    }

    // -------------------------------------------------------------
    // 4. ORDERS & CHECKOUT ENDPOINTS (Persistent Orders)
    // -------------------------------------------------------------
    if (pathname.startsWith('/api/orders') || pathname === '/api/checkout') {
      const parts = pathname.split('/').filter(Boolean); // ['api', 'orders', ':id'?]
      const orderId = parts[2] ? parseInt(parts[2], 10) : null;
      let orders = await readCollection('orders');
      let cart = await readCollection('cart');
      const products = await readCollection('products');

      // GET /api/orders
      if (method === 'GET' && !orderId) {
        return reply(200, { success: true, count: orders.length, data: orders });
      }

      // GET /api/orders/:id
      if (method === 'GET' && orderId) {
        const order = orders.find(o => o.id === orderId);
        if (!order) return reply(404, { success: false, error: 'Order not found' });
        return reply(200, { success: true, data: order });
      }

      // POST /api/orders or POST /api/checkout
      if (method === 'POST' && (pathname === '/api/orders' || pathname === '/api/checkout')) {
        const body = await getRequestBody(req);

        // Can receive items directly or pull from persistent cart
        let orderItems = body.items;
        if (!orderItems || !orderItems.length) {
          if (cart.length === 0) {
            return reply(400, { success: false, error: 'Cart is empty. Add items before checking out.' });
          }
          orderItems = cart.map(c => ({ productId: c.productId, quantity: c.quantity }));
        }

        // Validate shipping details
        const customer = body.customer || {
          firstName: body.firstName || 'Guest',
          lastName: body.lastName || 'Musician',
          email: body.email || 'customer@example.com',
          address: body.address || '123 Harmony Lane',
          city: body.city || 'Music City',
          zip: body.zip || '90210'
        };

        // Populate item details and calculate total
        let grandTotal = 0;
        const populatedItems = orderItems.map(item => {
          const product = products.find(p => p.id === item.productId);
          const price = product ? product.price : 0;
          const subtotal = price * item.quantity;
          grandTotal += subtotal;
          return {
            productId: item.productId,
            name: product ? product.name : 'Unknown Product',
            price: price,
            quantity: item.quantity,
            subtotal: parseFloat(subtotal.toFixed(2))
          };
        });

        const newOrder = {
          id: orders.length > 0 ? Math.max(...orders.map(o => o.id)) + 1 : 1001,
          customer: customer,
          items: populatedItems,
          totalAmount: parseFloat(grandTotal.toFixed(2)),
          status: 'Processing',
          createdAt: new Date().toISOString()
        };

        orders.push(newOrder);
        await writeCollection('orders', orders); // Persist order to disk

        // Clear cart after checkout
        await writeCollection('cart', []);

        return reply(201, {
          success: true,
          message: 'Order placed successfully and persisted to disk',
          data: newOrder
        });
      }

      // PUT /api/orders/:id - Update order status
      if (method === 'PUT' && orderId) {
        const index = orders.findIndex(o => o.id === orderId);
        if (index === -1) return reply(404, { success: false, error: 'Order not found' });

        const body = await getRequestBody(req);
        if (!body.status) {
          return reply(400, { success: false, error: 'status is required (e.g. Processing, Shipped, Delivered, Cancelled)' });
        }

        orders[index].status = body.status;
        await writeCollection('orders', orders); // Persist update
        return reply(200, { success: true, message: 'Order status updated', data: orders[index] });
      }

      // DELETE /api/orders/:id
      if (method === 'DELETE' && orderId) {
        const index = orders.findIndex(o => o.id === orderId);
        if (index === -1) return reply(404, { success: false, error: 'Order not found' });

        const deleted = orders.splice(index, 1)[0];
        await writeCollection('orders', orders); // Persist delete
        return reply(200, { success: true, message: 'Order deleted', data: deleted });
      }
    }

    // Default 404 handler
    reply(404, { success: false, error: `Route not found: ${method} ${pathname}` });

  } catch (error) {
    reply(500, { success: false, error: error.message });
  }
});

// Initialize persistent files before starting HTTP server
initStorage().then(() => {
  server.listen(PORT, () => {
    console.log(`Chord Masters Persistent Ecommerce API running on http://localhost:${PORT}`);
    console.log(`Persistent data stored in: ./data/*.json`);
  });
}).catch(err => {
  console.error('Failed to initialize storage:', err);
});

module.exports = server;
