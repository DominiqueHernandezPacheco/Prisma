import React, { useEffect, useState } from 'react';
import '../styles/ArticlePage.css';

function FigureGallery({ figures }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const isOpen = activeIndex !== null;

  const goTo = (delta) => {
    setActiveIndex((i) => (i + delta + figures.length) % figures.length);
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKey = (e) => {
      if (e.key === 'Escape') setActiveIndex(null);
      else if (e.key === 'ArrowRight') goTo(1);
      else if (e.key === 'ArrowLeft') goTo(-1);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, figures.length]);

  const active = isOpen ? figures[activeIndex] : null;

  return (
    <>
      <div className="figure-gallery">
        {figures.map((fig, i) => (
          <button
            key={fig.url}
            type="button"
            className="figure-thumb"
            onClick={() => setActiveIndex(i)}
          >
            <img src={fig.url} alt={fig.label || `Figura ${i + 1}`} loading="lazy" />
            {fig.label && <span className="figure-label">{fig.label}</span>}
          </button>
        ))}
      </div>

      {active && (
        <div className="figure-lightbox" onClick={() => setActiveIndex(null)}>
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setActiveIndex(null)}
            aria-label="Cerrar"
          >
            ✕
          </button>

          {figures.length > 1 && (
            <button
              type="button"
              className="lightbox-nav lightbox-prev"
              onClick={(e) => {
                e.stopPropagation();
                goTo(-1);
              }}
              aria-label="Figura anterior"
            >
              ‹
            </button>
          )}

          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-image-wrap">
              <img src={active.url} alt={active.label || 'Figura'} />
            </div>
            <div className="lightbox-info">
              {figures.length > 1 && (
                <span className="lightbox-counter">
                  {activeIndex + 1} / {figures.length}
                </span>
              )}
              {active.label && <p className="lightbox-label">{active.label}</p>}
              {active.caption && <p className="figure-caption">{active.caption}</p>}
            </div>
          </div>

          {figures.length > 1 && (
            <button
              type="button"
              className="lightbox-nav lightbox-next"
              onClick={(e) => {
                e.stopPropagation();
                goTo(1);
              }}
              aria-label="Siguiente figura"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default FigureGallery;
