import React, { useState } from 'react';
import { formatPrice } from '../api';

const FALLBACK_IMG = '/images/acoustic_guitar_1790777072176.jpg';

export default function ProductCard({ product, onAddToCart }) {
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const handleAdd = async () => {
    setAdding(true);
    try {
      const ok = await onAddToCart(product.id, qty);
      if (ok) {
        setAdded(true);
        setTimeout(() => setAdded(false), 1500);
      }
    } finally {
      setAdding(false);
    }
  };

  const outOfStock = product.stock <= 0;

  return (
    <div className="col-md-6 col-lg-4 col-xl-3">
      <div className="card h-100 card-dark rounded-4 overflow-hidden shadow-sm">
        <img
          src={product.imageUrl || FALLBACK_IMG}
          className="card-img-top object-fit-cover"
          style={{ height: '220px' }}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMG;
          }}
        />
        <div className="card-body p-4 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="badge badge-muted rounded-pill">{product.category}</span>
            <small className={outOfStock ? 'text-danger' : 'text-success'}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </small>
          </div>

          <h5 className="card-title fw-bold text-white mb-1">{product.name}</h5>
          <p
            className="text-secondary small mb-3 flex-grow-1"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {product.description || ''}
          </p>

          <div className="text-gold small mb-2">
            <i className="bi bi-star-fill me-1"></i>
            <span>{Number(product.rating || 4.8).toFixed(1)}</span>
          </div>

          <h5 className="text-white fw-bold mb-3 mt-auto">
            {formatPrice(product.price)}
          </h5>

          <div className="d-flex gap-2">
            <input
              type="number"
              min="1"
              max={Math.max(1, product.stock)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="form-control form-control-sm input-dark text-center rounded-pill"
              style={{ width: '64px' }}
              disabled={outOfStock || adding}
              aria-label="Quantity"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock || adding}
              className={`btn rounded-pill fw-medium flex-grow-1 ${
                added ? 'btn-success' : 'btn-outline-gold'
              }`}
            >
              {adding ? (
                <>
                  <span className="spinner-border spinner-border-sm me-1"></span>
                  Adding...
                </>
              ) : added ? (
                <>
                  <i className="bi bi-check-lg me-1"></i>
                  Added!
                </>
              ) : (
                <>
                  <i className="bi bi-cart-plus me-1"></i>
                  Add to Cart
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
