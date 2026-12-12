import React, { useState } from 'react';
import { apiRequest, formatPrice } from '../api';

export default function CheckoutPage({ user, cart, onOrderCompleted, onNavigate }) {
  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    address: '',
    city: '',
    zipCode: '',
    cardNumber: '',
    expiry: '',
    cvc: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  if (confirmedOrder) {
    return (
      <div className="container py-5 animate-fade">
        <div className="card card-static rounded-4 p-5 mx-auto text-center" style={{ maxWidth: '620px' }}>
          <i className="bi bi-patch-check-fill text-success fs-1 mb-3"></i>
          <h3 className="text-white fw-bold mb-2">Thank you for your order!</h3>
          <p className="text-secondary mb-3">
            Order <strong className="text-gold">#{confirmedOrder.id}</strong> has been
            saved to PostgreSQL.
          </p>
          <p className="text-light mb-4">
            Total Paid: <strong>{formatPrice(confirmedOrder.total)}</strong> | Status:{' '}
            <span className="badge bg-success">{confirmedOrder.status}</span>
          </p>
          <div className="d-flex justify-content-center gap-3">
            <button
              type="button"
              className="btn btn-gold rounded-pill px-4"
              onClick={() => onNavigate('orders')}
            >
              View My Orders
            </button>
            <button
              type="button"
              className="btn btn-outline-gold rounded-pill px-4"
              onClick={() => onNavigate('home')}
            >
              Back to Showroom
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user || cart.items.length === 0) {
    return (
      <div className="container py-5 text-center animate-fade">
        <div className="card card-static rounded-4 p-5 mx-auto" style={{ maxWidth: '520px' }}>
          <h4 className="text-white mb-3">Your cart is empty</h4>
          <button
            type="button"
            className="btn btn-gold rounded-pill px-4"
            onClick={() => onNavigate('home')}
          >
            Back to Showroom
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const order = await apiRequest('/checkout', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setConfirmedOrder(order);
      await onOrderCompleted();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5 animate-fade">
      <h2 className="fw-bolder text-white mb-4">
        Secure <span className="text-gold">Checkout</span>
      </h2>

      {error && <div className="alert alert-danger rounded-3">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-8">
          <form onSubmit={handleSubmit} className="card card-static rounded-4 p-4">
            <h5 className="text-white fw-bold mb-3">Shipping Details</h5>
            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label text-secondary small">First Name</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={form.firstName}
                  onChange={updateField('firstName')}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label text-secondary small">Last Name</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={form.lastName}
                  onChange={updateField('lastName')}
                  required
                />
              </div>
              <div className="col-12">
                <label className="form-label text-secondary small">Address</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={form.address}
                  onChange={updateField('address')}
                  required
                  minLength={3}
                />
              </div>
              <div className="col-md-7">
                <label className="form-label text-secondary small">City</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={form.city}
                  onChange={updateField('city')}
                  required
                />
              </div>
              <div className="col-md-5">
                <label className="form-label text-secondary small">ZIP Code</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={form.zipCode}
                  onChange={updateField('zipCode')}
                  required
                  minLength={3}
                />
              </div>
            </div>

            <h5 className="text-white fw-bold mb-3">Payment Details</h5>
            <div className="row g-3 mb-4">
              <div className="col-12">
                <label className="form-label text-secondary small">Card Number</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  placeholder="4242 4242 4242 4242"
                  value={form.cardNumber}
                  onChange={updateField('cardNumber')}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label text-secondary small">Expiry (MM/YY)</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  placeholder="12/28"
                  value={form.expiry}
                  onChange={updateField('expiry')}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label text-secondary small">CVC</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  placeholder="123"
                  value={form.cvc}
                  onChange={updateField('cvc')}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-gold btn-lg rounded-pill w-100 fw-semibold"
            >
              {submitting ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2"></span>
                  Processing Order...
                </>
              ) : (
                `Pay ${formatPrice(cart.total)}`
              )}
            </button>
          </form>
        </div>

        <div className="col-lg-4">
          <div className="card card-static rounded-4 p-4">
            <h5 className="text-white fw-bold mb-3">Items ({cart.itemCount})</h5>
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="d-flex justify-content-between small text-secondary mb-2"
              >
                <span>
                  {item.name} x{item.quantity}
                </span>
                <span className="text-white">{formatPrice(item.lineTotal)}</span>
              </div>
            ))}
            <hr className="border-secondary" />
            <div className="d-flex justify-content-between text-white fw-bold fs-5">
              <span>Total</span>
              <span className="text-gold">{formatPrice(cart.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
