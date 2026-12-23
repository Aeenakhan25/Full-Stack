import React from 'react';

export default function HeroSection({ onExplore }) {
  return (
    <section className="hero-section py-5 animate-fade border-bottom border-dark">
      <div className="container py-4">
        <div className="row align-items-center">
          <div className="col-lg-6 mb-5 mb-lg-0 pe-lg-5">
            <span className="badge badge-muted fs-6 px-3 py-2 rounded-pill shadow-sm mb-4 border border-secondary">
              The 2026 Collection
            </span>
            <h1 className="display-4 fw-bolder text-white mb-4">
              Crafting Your <br />
              <span className="text-gold">Sonic Journey.</span>
            </h1>
            <p className="fs-5 text-secondary mb-5">
              Premium, handcrafted instruments for musicians who demand perfection.
              Explore our muted, elegant showroom powered by React &amp; PostgreSQL.
            </p>
            <button
              type="button"
              onClick={onExplore}
              className="btn btn-gold btn-lg rounded-pill px-5 shadow-lg"
            >
              Explore Instruments
            </button>
          </div>
          <div className="col-lg-6">
            <img
              src="/images/hero_band_1790777161801.jpg"
              alt="Live Band"
              className="img-fluid rounded-4 shadow-lg border border-secondary"
              style={{ opacity: 0.9 }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
