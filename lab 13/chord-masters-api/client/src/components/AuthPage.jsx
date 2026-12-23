import React, { useState } from 'react';
import { apiRequest } from '../api';

export default function AuthPage({ mode, onAuthSuccess, onSwitchMode }) {
  const isSignup = mode === 'signup';
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fillAdminCreds = () => {
    setEmail('admin@chordmasters.com');
    setPassword('Admin@123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const endpoint = isSignup ? '/auth/signup' : '/auth/login';
      const body = isSignup
        ? { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const session = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      onAuthSuccess(session.accessToken, session.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5 animate-fade">
      <div className="card card-static rounded-4 p-4 p-md-5 mx-auto" style={{ maxWidth: '480px' }}>
        <div className="text-center mb-4">
          <i className="bi bi-music-note-beamed text-gold fs-1"></i>
          <h3 className="text-white fw-bold mt-2">
            {isSignup ? 'Create Account' : 'Welcome Back'}
          </h3>
          <p className="text-secondary small mb-0">
            {isSignup
              ? 'Join Chord Masters to shop and track orders.'
              : 'Sign in to access your cart and orders.'}
          </p>
        </div>

        {error && <div className="alert alert-danger rounded-3">{error}</div>}

        <form onSubmit={handleSubmit}>
          {isSignup && (
            <div className="row g-3 mb-3">
              <div className="col-6">
                <label className="form-label text-secondary small">First Name</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="col-6">
                <label className="form-label text-secondary small">Last Name</label>
                <input
                  type="text"
                  className="form-control input-dark"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="mb-3">
            <label className="form-label text-secondary small">Email</label>
            <input
              type="email"
              className="form-control input-dark"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label text-secondary small">
              Password {isSignup && '(min 8 characters)'}
            </label>
            <input
              type="password"
              className="form-control input-dark"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isSignup ? 8 : 1}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-gold btn-lg rounded-pill w-100 fw-semibold mb-3"
          >
            {loading ? 'Please wait...' : isSignup ? 'Sign Up' : 'Log In'}
          </button>

          {!isSignup && (
            <button
              type="button"
              onClick={fillAdminCreds}
              className="btn btn-outline-gold btn-sm rounded-pill w-100 mb-3"
            >
              Fill Seeded Admin Credentials
            </button>
          )}
        </form>

        <div className="text-center small text-secondary">
          {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className="btn btn-link text-gold p-0 align-baseline"
            onClick={() => onSwitchMode(isSignup ? 'login' : 'signup')}
          >
            {isSignup ? 'Log In' : 'Sign Up'}
          </button>
        </div>
      </div>
    </div>
  );
}
