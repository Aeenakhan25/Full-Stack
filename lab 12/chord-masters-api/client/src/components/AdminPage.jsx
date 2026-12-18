import React, { useEffect, useState } from 'react';
import { apiRequest, formatPrice } from '../api';

const CATEGORIES = ['Guitars', 'Electric', 'Bass', 'Drums', 'Keys', 'Orchestra'];

export default function AdminPage({ user, onNotify }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({
    name: '',
    price: '',
    category: 'Electric',
    description: '',
    imageUrl: '/images/electric_guitar_1790777083554.jpg',
    stock: '10',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadProducts = () => {
    apiRequest('/products')
      .then((data) => setProducts(data))
      .catch(() => {});
  };

  useEffect(() => {
    loadProducts();
  }, []);

  if (!user || user.role !== 'admin') {
    return (
      <div className="container py-5 text-center">
        <div className="alert alert-warning d-inline-block">
          Admin access required. Please log in with an admin account.
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest('/products', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          price: Number(form.price),
          category: form.category,
          description: form.description.trim(),
          imageUrl: form.imageUrl.trim() || null,
          stock: Number(form.stock),
        }),
      });
      setProducts((prev) => [...prev, created]);
      setForm({
        name: '',
        price: '',
        category: 'Electric',
        description: '',
        imageUrl: '/images/electric_guitar_1790777083554.jpg',
        stock: '10',
      });
      onNotify(`Published "${created.name}" to PostgreSQL!`, 'success');
    } catch (err) {
      onNotify(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    try {
      await apiRequest(`/products/${id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      onNotify(`Deleted "${name}".`, 'info');
    } catch (err) {
      onNotify(err.message, 'danger');
    }
  };

  return (
    <div className="container py-5 animate-fade">
      <h2 className="fw-bolder text-white mb-4">
        Admin <span className="text-gold">Inventory</span>
      </h2>

      <div className="row g-4">
        <div className="col-lg-5">
          <form onSubmit={handleSubmit} className="card card-static rounded-4 p-4">
            <h5 className="text-white fw-bold mb-3">Publish New Instrument</h5>
            <div className="mb-3">
              <label className="form-label text-secondary small">Name</label>
              <input
                type="text"
                className="form-control input-dark"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="row g-3 mb-3">
              <div className="col-6">
                <label className="form-label text-secondary small">Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-control input-dark"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
              <div className="col-6">
                <label className="form-label text-secondary small">Stock</label>
                <input
                  type="number"
                  min="0"
                  className="form-control input-dark"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label text-secondary small">Category</label>
              <select
                className="form-select input-dark"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label text-secondary small">Image URL</label>
              <input
                type="text"
                className="form-control input-dark"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              />
            </div>
            <div className="mb-4">
              <label className="form-label text-secondary small">Description</label>
              <textarea
                rows="3"
                className="form-control input-dark"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-gold rounded-pill w-100 fw-semibold"
            >
              {submitting ? 'Publishing...' : 'Publish Instrument'}
            </button>
          </form>
        </div>

        <div className="col-lg-7">
          <div className="card card-static rounded-4 p-4">
            <h5 className="text-white fw-bold mb-3">
              Catalog ({products.length} items)
            </h5>
            <div className="table-responsive">
              <table className="table table-dark table-borderless align-middle mb-0">
                <thead className="border-bottom border-secondary small text-secondary">
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-bottom border-dark">
                      <td className="fw-semibold text-white">{p.name}</td>
                      <td>
                        <span className="badge badge-muted">{p.category}</span>
                      </td>
                      <td className="text-gold">{formatPrice(p.price)}</td>
                      <td>{p.stock}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.name)}
                          className="btn btn-outline-danger btn-sm rounded-pill"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
