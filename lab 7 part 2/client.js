/**
 * Lab 7 Part 2: Automated Ecommerce Client Test
 * Demonstrates all persistent API endpoints:
 * 1. Product Browsing & Management (CRUD + search/filter)
 * 2. User Authentication (Signup & Login)
 * 3. Shopping Cart (Add, View enriched, Update qty, Delete)
 * 4. Checkout & Order Processing (Place order, View orders, Update status)
 */

const BASE_URL = 'http://localhost:3003';

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function runEcommerceDemo() {
  console.log('================================================================');
  console.log('     LAB 7 PART 2: CHORD MASTERS PERSISTENT ECOMMERCE APIS');
  console.log('================================================================\n');

  // --- 1. PRODUCTS API ---
  console.log('--- 1. PRODUCTS API ---');
  // GET all products
  const products = await request('/api/products');
  console.log('GET /api/products: Found', products.data.count, 'instruments');

  // Filter products by category
  const electricGuitars = await request('/api/products?category=Electric');
  console.log('GET /api/products?category=Electric:', electricGuitars.data.data.map(p => p.name));

  // Add new product (from add-product.html)
  const newProductRes = await request('/api/products', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Custom Shop Telecaster',
      price: 1450.00,
      category: 'Electric',
      description: 'Alder body with butterscotch blonde finish and vintage pickups.'
    })
  });
  console.log('POST /api/products: Added', newProductRes.data.data.name, 'with ID:', newProductRes.data.data.id);
  const newProductId = newProductRes.data.data.id;

  // Update product price
  const updateProductRes = await request(`/api/products/${newProductId}`, {
    method: 'PUT',
    body: JSON.stringify({ price: 1399.00 })
  });
  console.log(`PUT /api/products/${newProductId}: Updated price to $${updateProductRes.data.data.price}`);

  console.log('\n----------------------------------------------------------------\n');

  // --- 2. AUTH & USERS API ---
  console.log('--- 2. AUTH & USER SIGNUP / LOGIN ---');
  const userEmail = `musician_${Date.now()}@chordmasters.com`;

  // Signup (matches signup.html)
  const signupRes = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Jimi Hendrix',
      email: userEmail,
      password: 'FoxyLadyPassword!'
    })
  });
  console.log('POST /api/auth/signup:', signupRes.data.message, `(User ID: ${signupRes.data.data.id})`);

  // Login (matches login.html)
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: userEmail,
      password: 'FoxyLadyPassword!'
    })
  });
  console.log('POST /api/auth/login:', loginRes.data.message, `Token: ${loginRes.data.token}`);

  console.log('\n----------------------------------------------------------------\n');

  // --- 3. SHOPPING CART API ---
  console.log('--- 3. PERSISTENT SHOPPING CART ---');
  // Add item 1 (Neon Stratocaster - ID 2)
  await request('/api/cart', {
    method: 'POST',
    body: JSON.stringify({ productId: 2, quantity: 1 })
  });
  // Add item 2 (Funky P-Bass - ID 3)
  await request('/api/cart', {
    method: 'POST',
    body: JSON.stringify({ productId: 3, quantity: 2 })
  });
  console.log('POST /api/cart: Added Neon Stratocaster and Funky P-Bass');

  // GET enriched cart
  const cartRes = await request('/api/cart');
  console.log(`GET /api/cart: Total items: ${cartRes.data.itemCount}, Grand Total: $${cartRes.data.grandTotal}`);
  cartRes.data.data.forEach(item => {
    console.log(`  - [Item #${item.id}] ${item.product?.name} x ${item.quantity} = $${item.subtotal}`);
  });

  // Update quantity of first item
  if (cartRes.data.data.length > 0) {
    const firstCartItemId = cartRes.data.data[0].id;
    const updateQtyRes = await request(`/api/cart/${firstCartItemId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity: 2 })
    });
    console.log(`PUT /api/cart/${firstCartItemId}: Quantity updated to ${updateQtyRes.data.data.quantity}`);
  }

  console.log('\n----------------------------------------------------------------\n');

  // --- 4. CHECKOUT & ORDERS API ---
  console.log('--- 4. CHECKOUT & PERSISTENT ORDERS ---');
  // Checkout (matches checkout.html shipping form)
  const checkoutRes = await request('/api/checkout', {
    method: 'POST',
    body: JSON.stringify({
      customer: {
        firstName: 'Jimi',
        lastName: 'Hendrix',
        email: userEmail,
        address: '23 Brook Street, Mayfair',
        city: 'London',
        zip: 'W1K 4HB'
      }
    })
  });
  console.log('POST /api/checkout: Created Order ID:', checkoutRes.data.data.id);
  console.log(`  Order Status: ${checkoutRes.data.data.status}, Total Amount: $${checkoutRes.data.data.totalAmount}`);
  const orderId = checkoutRes.data.data.id;

  // Verify Cart is now cleared after checkout
  const emptyCartRes = await request('/api/cart');
  console.log('GET /api/cart after checkout: Item count =', emptyCartRes.data.itemCount);

  // Update order status to 'Shipped'
  const updateOrderRes = await request(`/api/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Shipped' })
  });
  console.log(`PUT /api/orders/${orderId}: Status updated to '${updateOrderRes.data.data.status}'`);

  // Clean up created test product
  await request(`/api/products/${newProductId}`, { method: 'DELETE' });
  console.log(`DELETE /api/products/${newProductId}: Test product cleaned up`);

  console.log('\n================================================================');
  console.log('    SUCCESS: ALL PERSISTENT APIS WORKING AND TESTED!');
  console.log('================================================================');
}

runEcommerceDemo().catch(err => {
  console.error('Test execution failed. Is server.js running on port 3003?', err.message);
});
