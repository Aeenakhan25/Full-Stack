import React, { useState } from 'react';

export default function Navbar({
  page,
  onNavigate,
  user,
  onLogout,
  cartCount,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNav = (targetPage) => {
    setMenuOpen(false);
    onNavigate(targetPage);
  };

  return (
    <nav className="navbar navbar-expand-lg bg-nav py-3 sticky-top">
      <div className="container">
        <button
          type="button"
          className="navbar-brand btn btn-link text-decoration-none d-flex align-items-center text-white fw-bolder fs-4 p-0"
          onClick={() => handleNav('home')}
        >
          <i className="bi bi-music-note-list text-gold me-2"></i>
          Chord Masters
        </button>

        <button
          className="navbar-toggler border-0"
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <i className="bi bi-list fs-1 text-light"></i>
        </button>

        <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`}>
          <ul className="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-4 fw-medium">
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link btn btn-link ${page === 'home' ? 'text-white fw-semibold' : 'text-secondary'}`}
                onClick={() => handleNav('home')}
              >
                Showroom
              </button>
            </li>
            {user && (
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link btn btn-link ${page === 'orders' ? 'text-white fw-semibold' : 'text-secondary'}`}
                  onClick={() => handleNav('orders')}
                >
                  My Orders
                </button>
              </li>
            )}
            {user?.role === 'admin' && (
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link btn btn-link ${page === 'admin' ? 'text-gold fw-semibold' : 'text-secondary'}`}
                  onClick={() => handleNav('admin')}
                >
                  Admin
                </button>
              </li>
            )}
          </ul>

          <div className="d-flex align-items-center gap-3 mt-3 mt-lg-0">
            {user ? (
              <>
                <span className="text-light small">
                  <i className="bi bi-person-check text-gold me-1"></i>
                  {user.firstName} {user.lastName}
                  {user.role === 'admin' && (
                    <span className="badge bg-warning text-dark ms-2">Admin</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className="btn btn-outline-secondary btn-sm rounded-pill text-white"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="nav-link btn btn-link text-secondary"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('signup')}
                  className="btn btn-outline-gold rounded-pill px-4"
                >
                  Sign Up
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleNav('cart')}
              className="btn btn-gold rounded-circle p-2 position-relative d-inline-flex align-items-center justify-content-center shadow-sm"
              style={{ width: '45px', height: '45px' }}
              title="Shopping Cart"
            >
              <i className="bi bi-cart-fill fs-5"></i>
              <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger border border-dark">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
