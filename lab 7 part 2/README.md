# Lab 7 Part 2: Chord Masters Full-Stack Ecommerce Store (Persistent REST APIs)

This folder contains the complete, full-stack application connecting the **Lab 3 Chord Masters** frontend to a **persistent REST API** built with Node.js.

## Directory Structure

```text
lab 7 part 2/
├── server.js               # Node.js HTTP server (APIs + Static File Hosting)
├── storage.js              # Persistence engine using node:fs/promises
├── client.js               # Automated CLI test suite
├── data/                   # Persistent JSON files on disk
│   ├── products.json       # Instrument catalog
│   ├── cart.json           # Live shopping cart
│   ├── users.json          # Registered accounts
│   └── orders.json         # Placed checkout orders
└── public/                 # Frontend Store Pages (Lab 3)
    ├── index.html          # Dynamic showroom + live cart counter
    ├── cart.html           # Interactive cart (dynamic totals, +/- qty, remove)
    ├── add-product.html    # Admin instrument publishing form (POST /api/products)
    ├── checkout.html       # Checkout & shipping form (POST /api/checkout)
    ├── login.html          # Authentication (POST /api/auth/login)
    ├── signup.html         # User registration (POST /api/auth/signup)
    └── images/             # Handcrafted instrument assets
```

---

## How It Works

1. **Integrated Web Server (`server.js`)**:
   - Serves the frontend directly from `public/` when opened in a browser at `http://localhost:3003`.
   - Handles REST API requests under `/api/*`.

2. **Persistent Storage Layer (`storage.js`)**:
   - Asynchronously reads and writes all data to disk in `data/*.json` using Node.js `fs/promises`.
   - Any instrument added, user registered, or order completed is permanently saved across server restarts.

3. **Live Connected Frontend**:
   - **Showroom (`index.html`)**: Dynamically fetches instruments from `GET /api/products` and sends `POST /api/cart` when clicking *"Add to Cart"*.
   - **Cart (`cart.html`)**: Reads from `GET /api/cart`, dynamically adjusts item quantities with `PUT /api/cart/:id`, and deletes with `DELETE /api/cart/:id`.
   - **Add Product (`add-product.html`)**: Publishes a new instrument directly to `POST /api/products`.
   - **Checkout (`checkout.html`)**: Reads active cart balance and submits shipping info to `POST /api/checkout`, automatically clearing the cart and generating an order.
   - **Auth (`login.html` & `signup.html`)**: Connects to `POST /api/auth/login` and `POST /api/auth/signup` and persists session state.

---

## Running the Application

1. **Start the Server:**
   ```powershell
   node "d:\Full Stack\lab 7 part 2\server.js"
   ```

2. **Open in Browser:**
   - Storefront: [http://localhost:3003](http://localhost:3003)
   - Shopping Cart: [http://localhost:3003/cart.html](http://localhost:3003/cart.html)
   - Admin (Add Instrument): [http://localhost:3003/add-product.html](http://localhost:3003/add-product.html)
   - API Docs: [http://localhost:3003/api](http://localhost:3003/api)

3. **Run Automated Test Suite (in a separate terminal):**
   ```powershell
   node "d:\Full Stack\lab 7 part 2\client.js"
   ```
