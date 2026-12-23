import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function ReviewsSection({ user, onNotify }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = () => {
    apiRequest('/reviews')
      .then((data) => setReviews(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      const created = await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({ rating: Number(rating), comment: comment.trim() }),
      });
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
      onNotify('Review published! Thank you.', 'success');
    } catch (err) {
      onNotify(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      className="py-5 bg-nav border-top"
      style={{ borderColor: '#321d36 !important' }}
    >
      <div className="container py-4">
        <div className="text-center mb-5 animate-fade">
          <h2 className="display-6 fw-bolder text-white">
            What The <span className="text-gold">Artists Say</span>
          </h2>
          <p className="text-secondary">Verified reviews stored in PostgreSQL.</p>
        </div>

        {user && (
          <form
            onSubmit={handleSubmit}
            className="card card-static rounded-4 p-4 mb-5 mx-auto"
            style={{ maxWidth: '680px' }}
          >
            <h5 className="text-white fw-bold mb-3">Leave a Review</h5>
            <div className="row g-3">
              <div className="col-sm-4">
                <label className="form-label text-secondary small">Rating</label>
                <select
                  className="form-select input-dark"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value={5}>5 Stars</option>
                  <option value={4.5}>4.5 Stars</option>
                  <option value={4}>4 Stars</option>
                  <option value={3}>3 Stars</option>
                  <option value={2}>2 Stars</option>
                  <option value={1}>1 Star</option>
                </select>
              </div>
              <div className="col-sm-8">
                <label className="form-label text-secondary small">Comment</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  placeholder="Share your experience with Chord Masters..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                  minLength={3}
                />
              </div>
            </div>
            <div className="mt-3 text-end">
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-gold rounded-pill px-4"
              >
                {submitting ? 'Posting...' : 'Post Review'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-center text-secondary">Loading reviews...</div>
        ) : (
          <div className="row g-4">
            {reviews.map((r) => (
              <div key={r.id} className="col-md-4">
                <div className="card card-dark h-100 rounded-4 p-4 shadow-sm animate-fade">
                  <div className="d-flex align-items-center mb-3">
                    <div
                      className="rounded-circle text-dark fw-bold d-flex align-items-center justify-content-center me-3"
                      style={{
                        width: '46px',
                        height: '46px',
                        backgroundColor: '#eab308',
                      }}
                    >
                      {(r.authorName || 'A').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h5 className="text-white mb-0">{r.authorName}</h5>
                      <div className="text-gold small">
                        <i className="bi bi-star-fill me-1"></i>
                        {r.rating} / 5
                      </div>
                    </div>
                  </div>
                  <p className="text-secondary mb-0">"{r.comment}"</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
