import React, { useEffect, useState } from 'react';
import { apiRequest, formatPrice } from '../api';

export default function OrdersPage({ user }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiRequest('/orders')
      .then((data) => setOrders(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="container py-5 animate-fade">
      <h2 className="fw-bolder text-white mb-4">
        My <span className="text-gold">Orders</span>
      </h2>

      {loading && <div className="text-secondary">Loading orders...</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && orders.length === 0 && (
        <div className="card card-static rounded-4 p-5 text-center text-secondary">
          You haven't placed any orders yet.
        </div>
      )}

      <div className="d-flex flex-column gap-3">
        {orders.map((order) => (
          <div key={order.id} className="card card-static rounded-4 p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
              <div>
                <h5 className="text-white fw-bold mb-1">
                  Order #{order.id}{' '}
                  <span className="badge bg-success ms-2">{order.status}</span>
                </h5>
                <small className="text-secondary">
                  Ship to: {order.firstName} {order.lastName}, {order.address},{' '}
                  {order.city} {order.zipCode} (Card ending {order.cardLast4})
                </small>
              </div>
              <div className="text-gold fw-bold fs-5">
                {formatPrice(order.total)}
              </div>
            </div>
            <ul className="list-unstyled mb-0 small text-secondary">
              {(order.items || []).map((item) => (
                <li key={item.id}>
                  • {item.productName} × {item.quantity} —{' '}
                  {formatPrice(item.unitPrice * item.quantity)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
