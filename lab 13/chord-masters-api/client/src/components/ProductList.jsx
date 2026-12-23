import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import ProductCard from './ProductCard';

export default function ProductList({ onAddToCart }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/products/categories')
      .then((cats) => setCategories(cats))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (selectedCategory !== 'All') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiRequest(`/products${qs}`)
      .then((data) => {
        if (active) setProducts(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCategory, searchQuery]);

  return (
    <section id="collection" className="py-5">
      <div className="container py-4">
        <div className="text-center mb-4 animate-fade">
          <h2 className="display-6 fw-bolder text-white">
            The <span className="text-gold">Instruments</span>
          </h2>
          <p className="text-secondary">
            Filter by category or search our PostgreSQL-backed catalog.
          </p>
        </div>

        {/* Category filter pills + search input */}
        <div className="row g-3 align-items-center mb-4">
          <div className="col-lg-8 d-flex flex-wrap gap-2">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`btn btn-sm rounded-pill px-3 ${
                  selectedCategory === cat ? 'btn-gold' : 'btn-outline-gold'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="col-lg-4">
            <div className="input-group">
              <span className="input-group-text input-dark">
                <i className="bi bi-search text-gold"></i>
              </span>
              <input
                type="text"
                className="form-control input-dark"
                placeholder="Search instruments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-outline-secondary text-white"
                  onClick={() => setSearchQuery('')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {loading && (
          <div className="text-center py-5">
            <div className="spinner-border text-warning" role="status"></div>
            <p className="text-secondary mt-2">Loading instruments...</p>
          </div>
        )}

        {error && !loading && (
          <div className="alert alert-danger rounded-3">{error}</div>
        )}

        {!loading && !error && products.length === 0 && (
          <div className="text-center text-secondary py-5">
            No instruments matched your filter.
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <div className="row g-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
