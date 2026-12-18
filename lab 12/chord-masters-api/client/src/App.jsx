import React, { useCallback, useEffect, useState } from 'react';
import {
  apiRequest,
  clearStoredSession,
  getStoredSession,
  saveStoredSession,
} from './api';
import AdminPage from './components/AdminPage';
import AuthPage from './components/AuthPage';
import CartPage from './components/CartPage';
import CheckoutPage from './components/CheckoutPage';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
import OrdersPage from './components/OrdersPage';
import ProductList from './components/ProductList';
import ReviewsSection from './components/ReviewsSection';

const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0 };
const VALID_PAGES = new Set(['home', 'cart', 'checkout', 'login', 'signup', 'admin', 'orders']);

function getPageFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(raw) ? raw : 'home';
}

export default function App() {
  const [page, setPage] = useState(getPageFromHash);
  const [user, setUser] = useState(() => getStoredSession().user);
  const [cart, setCart] = useState(EMPTY_CART);
  const [toast, setToast] = useState(null);

  const navigate = useCallback((targetPage) => {
    const next = VALID_PAGES.has(targetPage) ? targetPage : 'home';
    setPage(next);
    const targetHash = next === 'home' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setPage(getPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Verify stored JWT session against GET /api/auth/me on startup
  useEffect(() => {
    const { token } = getStoredSession();
    if (!token) return;
    apiRequest('/auth/me')
      .then((verifiedUser) => {
        saveStoredSession(token, verifiedUser);
        setUser(verifiedUser);
      })
      .catch(() => {
        clearStoredSession();
        setUser(null);
        setCart(EMPTY_CART);
      });
  }, []);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    const { token } = getStoredSession();
    if (!token) {
      setCart(EMPTY_CART);
      return;
    }
    try {
      const data = await apiRequest('/cart');
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [user, refreshCart]);

  const handleAuthSuccess = (token, nextUser) => {
    saveStoredSession(token, nextUser);
    setUser(nextUser);
    navigate('home');
    notify(`Welcome, ${nextUser.firstName}!`, 'success');
  };

  const handleLogout = () => {
    clearStoredSession();
    setUser(null);
    setCart(EMPTY_CART);
    navigate('home');
    notify('You have been logged out.', 'info');
  };

  const handleAddToCart = async (productId, quantity = 1) => {
    if (!user) {
      notify('Please log in to add items to your cart.', 'warning');
      navigate('login');
      return false;
    }
    try {
      const updated = await apiRequest('/cart', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      });
      setCart(updated);
      return true;
    } catch (err) {
      notify(err.message, 'danger');
      return false;
    }
  };

  const handleUpdateCartQty = async (productId, quantity) => {
    try {
      const updated = await apiRequest(`/cart/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const handleRemoveCartItem = async (productId) => {
    try {
      const updated = await apiRequest(`/cart/${productId}`, {
        method: 'DELETE',
      });
      setCart(updated);
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const handleClearCart = async () => {
    try {
      const updated = await apiRequest('/cart', { method: 'DELETE' });
      setCart(updated);
    } catch (err) {
      notify(err.message, 'danger');
    }
  };

  const scrollToCollection = () => {
    const el = document.getElementById('collection');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      <Navbar
        page={page}
        onNavigate={navigate}
        user={user}
        onLogout={handleLogout}
        cartCount={cart.itemCount}
      />

      {toast && (
        <div
          className="position-fixed bottom-0 end-0 p-3"
          style={{ zIndex: 1080 }}
        >
          <div className={`alert alert-${toast.type} shadow-lg mb-0 rounded-pill px-4`}>
            {toast.message}
          </div>
        </div>
      )}

      <main className="flex-grow-1">
        {page === 'home' && (
          <>
            <HeroSection onExplore={scrollToCollection} />
            <ProductList onAddToCart={handleAddToCart} />
            <ReviewsSection user={user} onNotify={notify} />
          </>
        )}

        {page === 'cart' && (
          <CartPage
            user={user}
            cart={cart}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onNavigate={navigate}
          />
        )}

        {page === 'checkout' && (
          <CheckoutPage
            user={user}
            cart={cart}
            onOrderCompleted={refreshCart}
            onNavigate={navigate}
          />
        )}

        {(page === 'login' || page === 'signup') && (
          <AuthPage
            mode={page}
            onAuthSuccess={handleAuthSuccess}
            onSwitchMode={navigate}
          />
        )}

        {page === 'admin' && <AdminPage user={user} onNotify={notify} />}

        {page === 'orders' && <OrdersPage user={user} />}
      </main>

      <footer className="py-4 text-center text-secondary small border-top border-dark">
        Chord Masters &copy; {new Date().getFullYear()} &middot; React + NestJS + PostgreSQL
      </footer>
    </div>
  );
}
