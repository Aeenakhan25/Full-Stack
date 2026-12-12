import React, { useState } from 'react';
import { formatPrice } from '../api';

const FALLBACK_IMG = '/images/acoustic_guitar_1790777072176.jpg';

export default function CartPage({
  user,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}) {
  const [busyId, setBusyId] = useState(null);

  if (!user) {
    return (
      <div className="container py-5 text-center animate-fade">
        <div className="card card-static rounded-4 p-5 mx-auto" style={{ maxWidth: '540px' }}>
          <i className="bi bi-lock-fill fs-1 text-gold mb-3"></i>
          <h3 className="text-white fw-bold mb-2">Sign in to view your cart</h3>
          <p className="text-secondary mb-4">
            Your shopping cart is tied to your Chord Masters account in PostgreSQL.
          </p>
          <div className="d-flex justify-content-center gap-3">
            <button
              type="button"
              className="btn btn-gold rounded-pill px-4"
              onClick={() => onNavigate('login')}
            >
              Log In
            </button>
            <button
              type="button"
              className="btn btn-outline-gold rounded-pill px-4"
              onClick={() => onNavigate('signup')}
            >
              Sign Up
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleQty = async (productId, nextQty) => {
    setBusyId(productId);
    try {
      await onUpdateQty(productId, nextQty);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (productId) => {
    setBusyId(productId);
    try {
      await onRemoveItem(productId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container py-5 animate-fade">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bolder text-white mb-0">
          Your <span className="text-gold">Cart</span>
        </h2>
        {cart.items.length > 0 && (
          <button
            type="button"
            className="btn btn-outline-danger btn-sm rounded-pill px-3"
            onClick={onClearCart}
          >
            <i className="bi bi-trash3 me-1"></i>Clear Cart
          </button>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="card card-static rounded-4 p-5 text-center">
          <i className="bi bi-cart-x fs-1 text-secondary mb-3"></i>
          <h4 className="text-white">Your cart is empty</h4>
          <p className="text-secondary mb-4">
            Browse our showroom to add instruments.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-gold rounded-pill px-4"
              onClick={() => onNavigate('home')}
            >
              Browse Showroom
            </button>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card card-static rounded-4 overflow-hidden">
              <div className="table-responsive">
                <table className="table table-dark table-borderless align-middle mb-0">
                  <thead className="border-bottom border-secondary">
                    <tr className="text-secondary small">
                      <th className="ps-4 py-3">Instrument</th>
                      <th>Price</th>
                      <th>Quantity</th>
                      <th>Total</th>
                      <th className="text-end pe-4">Remove</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.items.map((item) => {
                      const busy = busyId === item.productId;
                      return (
                        <tr key={item.productId} className="border-bottom border-dark">
                          <td className="ps-4 py-3">
                            <div className="d-flex align-items-center">
                              <img
                                src={item.imageUrl || FALLBACK_IMG}
                                alt={item.name}
                                className="rounded-3 object-fit-cover me-3 border border-secondary"
                                style={{ width: '72px', height: '72px' }}
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_IMG;
                                }}
                              />
                              <div>
                                <h6 className="mb-1 fw-bold text-white">{item.name}</h6>
                                <small className={item.inStock ? 'text-success' : 'text-danger'}>
                                  {item.inStock ? 'In Stock' : 'Insufficient Stock'}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td className="fw-semibold">{formatPrice(item.price)}</td>
                          <td>
                            <div className="input-group input-group-sm" style={{ width: '110px' }}>
                              <button
                                type="button"
                                disabled={busy}
                                className="btn btn-outline-secondary text-white border-secondary"
                                onClick={() => handleQty(item.productId, item.quantity - 1)}
                              >
                                -
                              </button>
                              <input
                                type="text"
                                readOnly
                                value={item.quantity}
                                className="form-control input-dark fw-bold text-center"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                className="btn btn-outline-secondary text-white border-secondary"
                                onClick={() => handleQty(item.productId, item.quantity + 1)}
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="fw-bold text-gold">{formatPrice(item.lineTotal)}</td>
                          <td className="text-end pe-4">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRemove(item.productId)}
                              className="btn btn-link text-danger fs-5 p-0 border-0"
                              title="Remove item"
                            >
                              <i className="bi bi-trash3"></i>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card card-static rounded-4 p-4">
              <h5 className="text-white fw-bold mb-4">Order Summary</h5>
              <div className="d-flex justify-content-between text-secondary mb-2">
                <span>Items ({cart.itemCount})</span>
                <span className="text-white">{formatPrice(cart.subtotal)}</span>
              </div>
              <div className="d-flex justify-content-between text-secondary mb-3">
                <span>Shipping</span>
                <span className="text-success fw-semibold">
                  {cart.shipping === 0 ? 'FREE' : formatPrice(cart.shipping)}
                </span>
              </div>
              <hr className="border-secondary" />
              <div className="d-flex justify-content-between text-white fw-bold fs-5 mb-4">
                <span>Total</span>
                <span className="text-gold">{formatPrice(cart.total)}</span>
              </div>
              <button
                type="button"
                className="btn btn-gold btn-lg rounded-pill w-100 fw-semibold"
                onClick={() => onNavigate('checkout')}
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
