import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getProperty } from '../api';
import ReportModal from '../components/ReportModal';
import './PropertyDetailPage.css';


// Contact numbers come from your env variables (client/.env and Vercel)
// Optional backup numbers, used only if a property has no number of its own
const FALLBACK_PHONE    = process.env.REACT_APP_ADMIN_PHONE || '';
const FALLBACK_WHATSAPP = process.env.REACT_APP_ADMIN_WHATSAPP || '';

// Owners often type numbers without a country code (e.g. 98765 43210).
// WhatsApp needs the country code, so this adds India's +91 when it's missing.
const DEFAULT_COUNTRY_CODE = '91';

// Turns whatever the owner typed into full international digits, e.g. "919876543210"
const fullNumber = (value) => {
  let d = String(value || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);                           // 0091 98765...
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);    // 098765 43210
  if (d.length === 10) d = DEFAULT_COUNTRY_CODE + d;                // 98765 43210
  return d.length >= 11 ? d : '';
};

export default function PropertyDetailPage() {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const location   = useLocation();
  const stripRef   = useRef(null);

  const [property,   setProperty]   = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [activeImg,  setActiveImg]  = useState(0);
  const [showReport, setShowReport] = useState(false);
  const [error,      setError]      = useState(false);

  // ── Load the property ──
  useEffect(() => {
    window.scrollTo(0, 0);
    setActiveImg(0);
    setError(false);

    // Hardcoded featured property passed through the router
    if (location.state && location.state.property) {
      setProperty(location.state.property);
      setLoading(false);
      return;
    }

    // "preview" with no data means something went wrong
    if (id === 'preview') {
      setError(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    getProperty(id)
      .then(({ data }) => {
        setProperty(data);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [id, location.state]);

  // Keeps the bottom of the page clear of the fixed contact bar on phones
  const hasProperty = Boolean(property);
  useEffect(() => {
    if (!hasProperty) return;
    document.body.classList.add('has-contact-bar');
    return () => document.body.classList.remove('has-contact-bar');
  }, [hasProperty]);

  if (loading) {
    return <div className="spinner" style={{ marginTop: '5rem' }} />;
  }

  if (error || !property) {
    return (
      <div className="pdp-error">
        <span>😕</span>
        <h2>Property not found</h2>
        <p>This listing may have been removed.</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          ← Back to listings
        </button>
      </div>
    );
  }

  const images    = Array.isArray(property.images)    ? property.images    : [];
  const amenities = Array.isArray(property.amenities) ? property.amenities : [];

  // ── Gallery: swipe on phones, arrows and thumbnails on desktop ──
  const goTo = (i) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  const handleScroll = () => {
    const el = stripRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== activeImg) setActiveImg(i);
  };

  // ── Contact buttons ──
  // ── Contact buttons: each property uses its own owner's numbers ──
  const callNumber =
    fullNumber(property.ownerPhone) || fullNumber(FALLBACK_PHONE);
  const waNumber =
    fullNumber(property.ownerWhatsapp) ||
    fullNumber(property.ownerPhone) ||
    fullNumber(FALLBACK_WHATSAPP);

  const PHONE = callNumber ? `+${callNumber}` : ''; // used by the Call button below

  const callDisabled = !property.isAvailable || !callNumber;
  const waDisabled   = !property.isAvailable || !waNumber;

  const waText =
    `Hi! I'm interested in "${property.title}" in ${property.area}, ${property.city}.` +
    (property.isHardcoded ? '' : `\n${window.location.href}`);
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`;

  // ── Property details rows ──
  const listed =
    property.isHardcoded || !property.createdAt
      ? 'Featured listing'
      : new Date(property.createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });

  const specs = [
    ['Address',      property.address],
    ['Area',         [property.area, property.city].filter(Boolean).join(', ')],
    ['Room type',    property.roomType],
    ['Availability', property.isAvailable ? 'Available now' : 'Not available'],
    ['Listed by',    property.ownerName || 'Nivas24 Team'],
    ['Listed on',    listed],
  ].filter(([, value]) => value);

  return (
    <div className="pdp-page">
      <div className="container">

        {/* Breadcrumb */}
        <div className="pdp-breadcrumb">
          <button onClick={() => navigate('/')} className="pdp-back">
            ← Back to listings
          </button>
          <span className="pdp-breadcrumb-sep">·</span>
          <span>{property.area}, {property.city}</span>
        </div>

        <div className="pdp-layout">

          {/* ══════════ LEFT COLUMN ══════════ */}
          <div className="pdp-left">

            {/* 1. Photos */}
            <div className="pdp-gallery">
              <div className="pdp-media">
                {images.length > 0 ? (
                  <div className="pdp-strip" ref={stripRef} onScroll={handleScroll}>
                    {images.map((img, i) => (
                      <div className="pdp-slide" key={i}>
                        <img
                          src={img}
                          alt={`${property.title} - photo ${i + 1}`}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pdp-no-image">
                    <span>🏠</span>
                    <p>No photos available</p>
                  </div>
                )}

                {images.length > 1 && (
                  <>
                    <div className="pdp-img-counter">
                      {activeImg + 1} / {images.length}
                    </div>

                    <button
                      className="pdp-arrow pdp-arrow-left"
                      onClick={() => goTo(activeImg === 0 ? images.length - 1 : activeImg - 1)}
                      aria-label="Previous photo"
                    >
                      ‹
                    </button>
                    <button
                      className="pdp-arrow pdp-arrow-right"
                      onClick={() => goTo(activeImg === images.length - 1 ? 0 : activeImg + 1)}
                      aria-label="Next photo"
                    >
                      ›
                    </button>

                    <div className="pdp-dots">
                      {images.map((_, i) => (
                        <span
                          key={i}
                          className={'pdp-dot' + (i === activeImg ? ' active' : '')}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="pdp-thumbs">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      className={'pdp-thumb' + (i === activeImg ? ' active' : '')}
                      onClick={() => goTo(i)}
                      aria-label={`Show photo ${i + 1}`}
                    >
                      <img src={img} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Description */}
            {property.description && (
              <div className="pdp-section pdp-description card">
                <h3 className="pdp-section-title">About this property</h3>
                <p className="pdp-description-text">{property.description}</p>
              </div>
            )}

            {/* 5. Amenities */}
            {amenities.length > 0 && (
              <div className="pdp-section pdp-amenities card">
                <h3 className="pdp-section-title">Amenities</h3>
                <div className="pdp-amenities-grid">
                  {amenities.map((a, i) => (
                    <div key={i} className="pdp-amenity-item">
                      <span className="pdp-amenity-check">✓</span>
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Safety tips */}
            <div className="pdp-section pdp-safety card">
              <h3 className="pdp-section-title">🛡️ Safety Tips</h3>
              <ul className="pdp-safety-list">
                <li>Always visit the property in person before making any payment</li>
                <li>Verify ownership documents before signing any agreement</li>
                <li>Never transfer money without a written rental agreement</li>
                <li>If anything seems suspicious, report the listing using the button on this page</li>
              </ul>
            </div>

          </div>

          {/* ══════════ RIGHT COLUMN ══════════ */}
          <div className="pdp-right">

            {/* 2. Title + price */}
            <div className="pdp-summary card">
              <div className="pdp-badges">
                <span className="badge badge-teal">{property.roomType}</span>
                <span className={'badge ' + (property.isAvailable ? 'badge-green' : 'badge-red')}>
                  {property.isAvailable ? '✅ Available' : '🔴 Not Available'}
                </span>
                {property.isHardcoded && (
                  <span className="badge badge-sand">⭐ Featured</span>
                )}
              </div>

              <h1 className="pdp-title">{property.title}</h1>
              <div className="pdp-loc">
                📍 {[property.area, property.city].filter(Boolean).join(', ')}
              </div>

              <div className="pdp-price-row">
                <span className="pdp-price">
                  Rs. {(property.priceMin || 0).toLocaleString()}
                  {property.priceMax && property.priceMax !== property.priceMin
                    ? ` – ${property.priceMax.toLocaleString()}`
                    : ''}
                </span>
                <span className="pdp-price-unit">/ month</span>
              </div>
            </div>

            {/* 4. Property details */}
            <div className="pdp-section pdp-details card">
              <h3 className="pdp-section-title">Property details</h3>
              <div className="pdp-specs">
                {specs.map(([label, value]) => (
                  <div className="pdp-spec" key={label}>
                    <span className="pdp-spec-label">{label}</span>
                    <span className="pdp-spec-value">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Contact: a card on desktop, a fixed bottom bar on phones */}
            <div className="pdp-contact-card card">
              <div className="pdp-contact">
                <a
                  className={'pdp-contact-btn pdp-call' + (callDisabled ? ' disabled' : '')}
                  href={callDisabled ? undefined : `tel:${PHONE}`}
                  aria-disabled={callDisabled}
                >
                  📞 Call Now
                </a>
                <a
                  className={'pdp-contact-btn pdp-wa' + (waDisabled ? ' disabled' : '')}
                  href={waDisabled ? undefined : waLink}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={waDisabled}
                >
                  💬 WhatsApp
                </a>
              </div>

              {property.isAvailable ? (
                <p className="pdp-contact-note">
                  Call or message the owner.
                </p>
              ) : (
                <p className="pdp-unavailable-note">
                  This property is currently not available.
                </p>
              )}
            </div>

            {/* 7. Report + trust strip */}
            <div className="pdp-foot">
              {!property.isHardcoded && (
                <button
                  className="report-listing-btn"
                  onClick={() => setShowReport(true)}
                >
                  🚩 Report this listing
                </button>
              )}

              <div className="pdp-guarantee card">
              </div>
            </div>

          </div>
        </div>
      </div>

      {showReport && !property.isHardcoded && (
        <ReportModal
          property={property}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
}