import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { searchArticles, getOverview, getGraph } from '../lib/api';
import GraphView from './GraphView';
import '../styles/SearchResourceComponent.css';
import nasaLogo from '../assets/nasaLogo.png';
import searchIcon from '../assets/lupaBusqueda.png';

function SearchResourceComponent() {
  const location = useLocation();
  const initialTerm = location.state?.searchTerm || '';

  const [searchTerm, setSearchTerm] = useState(initialTerm);
  const [lastQuery, setLastQuery] = useState(initialTerm);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [overview, setOverview] = useState('');
  const [overviewLoading, setOverviewLoading] = useState(false);

  const [graphLinks, setGraphLinks] = useState([]);
  const [graphLoading, setGraphLoading] = useState(false);

  const runSearch = useCallback(async (term) => {
    if (!term.trim()) return;
    setLoading(true);
    setError(null);
    setOverview('');
    setGraphLinks([]);
    setLastQuery(term);

    try {
      const { results: found } = await searchArticles(term);
      setResults(found);

      if (found.length > 0) {
        const topPmcids = found.slice(0, 12).map((a) => a.pmcid);

        setOverviewLoading(true);
        getOverview(term, found.slice(0, 8).map((a) => a.pmcid))
          .then(({ overview: text }) => setOverview(text))
          .catch(() => setOverview(''))
          .finally(() => setOverviewLoading(false));

        setGraphLoading(true);
        getGraph(topPmcids)
          .then(({ links }) => setGraphLinks(links))
          .catch(() => setGraphLinks([]))
          .finally(() => setGraphLoading(false));
      }
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTerm) runSearch(initialTerm);
    // Solo en el montaje: la búsqueda siguiente ya la dispara handleSearch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    runSearch(searchTerm);
  };

  const graphNodes = results.slice(0, 12).map((a) => ({ id: a.pmcid, título: a.título }));

  return (
    <div className="context-container">
      <div className="search-bar">
        <form className="search-form-context" onSubmit={handleSearch}>
          <img src={nasaLogo} alt="NASA Logo" className="nasa-logo-context" />
          <input
            type="text"
            placeholder="Busca publicaciones de la NASA..."
            className="search-input-context"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <button type="submit" className="search-button-context">
            <img src={searchIcon} alt="Buscar" className="search-icon-context" />
          </button>
        </form>
      </div>

      <div className="context-box">
        <h2 className="context-title">Resultados de la Búsqueda</h2>
        <p className="context-description">
          {loading
            ? 'Buscando…'
            : `${results.length} artículo${results.length === 1 ? '' : 's'} encontrado${
                results.length === 1 ? '' : 's'
              } para "${lastQuery}".`}
        </p>

        {(overviewLoading || overview || graphLoading || graphNodes.length > 0) && (
          <div className="overview-graph-grid">
            <div className="overview-box">
              <h3 className="overview-title">Síntesis del corpus</h3>
              <p className="overview-text">
                {overviewLoading ? 'Generando síntesis…' : overview || 'Sin síntesis disponible.'}
              </p>
            </div>

            {graphNodes.length > 1 && (
              <div className="overview-box graph-box">
                <h3 className="overview-title">Cómo se enlazan estos artículos</h3>
                {graphLoading ? (
                  <p className="overview-text">Calculando conexiones…</p>
                ) : (
                  <>
                    <GraphView nodes={graphNodes} links={graphLinks} height={360} />
                    <p className="graph-hint">Arrastra los nodos · clic para abrir el artículo</p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {error && <p className="no-results-message">Error: {error}</p>}

      <div className="related-articles-section">
        <h3 className="section-title">Artículos</h3>
        <ul className="articles-list">
          {results.length > 0
            ? results.map((article) => (
                <li key={article.pmcid} className="article-item">
                  <Link to={`/article/${article.pmcid}`} className="article-link">
                    <p className="article-item-title">{article.título}</p>
                    <p className="article-item-meta">
                      {article.autor} · {article['año de publicación'] || 's/f'}
                    </p>
                    <p className="article-summary">{(article.abstract || '').slice(0, 220)}…</p>
                    {article.keywords?.length > 0 && (
                      <div className="card-keywords">
                        {article.keywords.map((kw, i) => (
                          <span key={kw} className={`card-keyword card-keyword-${i % 4}`}>
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                </li>
              ))
            : !loading && <p className="no-results-message">No se encontraron artículos que coincidan.</p>}
        </ul>
      </div>
    </div>
  );
}

export default SearchResourceComponent;
