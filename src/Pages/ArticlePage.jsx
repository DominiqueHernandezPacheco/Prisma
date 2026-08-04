import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getArticle, getExtraction, getRelatedArticles } from '../lib/api';
import FigureGallery from '../components/FigureGallery';
import GraphView from '../components/GraphView';
import ChatWidget from '../components/ChatWidget';
import SelectionExplainer from '../components/SelectionExplainer';
import '../styles/SearchResourceComponent.css';
import '../styles/ArticlePage.css';

const KeywordButton = ({ name, description }) => {
  const [show, setShow] = useState(false);
  return (
    <div
      className="keyword-container"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      <span className="keyword">{name}</span>
      {show && <div className="keyword-tooltip">{description}</div>}
    </div>
  );
};

function ArticlePage() {
  const { pmcid } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // location.key === 'default' means this is the first entry in the tab's
  // history (e.g. a direct link/refresh) — there's nothing to go back to.
  const canGoBack = location.key !== 'default';
  const handleBack = () => (canGoBack ? navigate(-1) : navigate('/'));

  const [article, setArticle] = useState(null);
  const [articleError, setArticleError] = useState(null);

  const [extraction, setExtraction] = useState(null);
  const [extractionLoading, setExtractionLoading] = useState(true);
  const [extractionError, setExtractionError] = useState(null);

  const [related, setRelated] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(true);

  useEffect(() => {
    setArticle(null);
    setArticleError(null);
    setExtraction(null);
    setExtractionLoading(true);
    setExtractionError(null);
    setRelated([]);
    setRelatedLoading(true);

    getArticle(pmcid).then(setArticle).catch((err) => setArticleError(err.message));

    getExtraction(pmcid)
      .then(setExtraction)
      .catch((err) => setExtractionError(err.message))
      .finally(() => setExtractionLoading(false));

    getRelatedArticles(pmcid)
      .then(({ related: r }) => setRelated(r))
      .catch(() => setRelated([]))
      .finally(() => setRelatedLoading(false));
  }, [pmcid]);

  if (articleError) {
    return (
      <div className="context-container article-page">
        <p className="no-results-message">No se pudo cargar el artículo: {articleError}</p>
        <button type="button" className="back-link" onClick={handleBack}>
          ← {canGoBack ? 'Volver' : 'Ir al inicio'}
        </button>
      </div>
    );
  }

  return (
    <div className="context-container article-page">
      <button type="button" className="back-link" onClick={handleBack}>
        ← {canGoBack ? 'Volver a la búsqueda' : 'Nueva búsqueda'}
      </button>

      {!article ? (
        <p className="article-loading">Cargando artículo…</p>
      ) : (
        <SelectionExplainer context={article.título}>
          <div className="overview-graph-grid">
            <div className="context-box">
              <div className="context-text-content">
                <h2 className="context-title">{article.título}</h2>
                <p className="article-meta">
                  {article.autor} · {article['año de publicación'] || 's/f'}
                </p>
                {article['link artículo —'] && (
                  <a
                    href={article['link artículo —']}
                    target="_blank"
                    rel="noreferrer"
                    className="article-doi-link"
                  >
                    Ver artículo original ↗
                  </a>
                )}
                <p className="context-description">{article.abstract}</p>
              </div>
            </div>

            {(relatedLoading || related.length > 0) && (
              <div className="context-box graph-box">
                <h3 className="overview-title">Artículos relacionados</h3>
                {relatedLoading ? (
                  <p className="overview-text">Calculando conexiones…</p>
                ) : (
                  <>
                    <GraphView
                      centerId={pmcid}
                      nodes={[
                        { id: pmcid, título: article.título },
                        ...related.map((r) => ({ id: r.pmcid, título: r.título })),
                      ]}
                      links={related.map((r) => ({ source: pmcid, target: r.pmcid, similarity: r.similarity }))}
                    />
                    <p className="graph-hint">Arrastra los nodos · clic para abrir otro artículo</p>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="related-articles-section">
            <h3 className="section-title">Análisis</h3>
            {extractionLoading && (
              <p className="article-loading">Generando hipótesis, metodología y resultados…</p>
            )}
            {extractionError && (
              <p className="no-results-message">No se pudo generar el análisis: {extractionError}</p>
            )}
            {extraction && (
              <div className="analysis-grid">
                <div className="analysis-block">
                  <h4>Hipótesis</h4>
                  <p>{extraction['hipótesis']}</p>
                </div>
                <div className="analysis-block">
                  <h4>Metodología</h4>
                  <p>{extraction['metodología']}</p>
                </div>
                <div className="analysis-block">
                  <h4>Resultados</h4>
                  <p>{extraction.resultados}</p>
                </div>
                {extraction['Frase de resumen'] && (
                  <p className="article-summary">“{extraction['Frase de resumen']}”</p>
                )}
                {extraction.keywords?.length > 0 && (
                  <div className="article-keywords">
                    {extraction.keywords.map((kw) => (
                      <KeywordButton
                        key={kw}
                        name={kw}
                        description={extraction['glosario de términos']?.[kw] || 'Sin descripción'}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {article.figuras?.length > 0 && (
            <div className="related-articles-section">
              <h3 className="section-title">Figuras del artículo</h3>
              <FigureGallery figures={article.figuras} />
            </div>
          )}

          <ChatWidget pmcid={pmcid} />
        </SelectionExplainer>
      )}
    </div>
  );
}

export default ArticlePage;
