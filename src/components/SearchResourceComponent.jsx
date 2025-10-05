// src/components/ContextComponent.jsx
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import allPublications from '/allPublications.json'; // Necesitamos el JSON completo para la re-búsqueda
import '../styles/SearchResourceComponent.css';

// Remove the incorrect backIcon import
import nasaLogo from '../assets/nasaLogo.png';
import searchIcon from '../assets/lupaBusqueda.png';
// Asume que la imagen de contexto es para la sección de contexto
import contextImage from '../assets/FotoImage.jpg'; 
//import backArrowIcon from '../assets/back-arrow.png'; // Asegúrate de tener este ícono si lo usas

const KeywordButton = ({ name, description }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  return (
    <div
      className="keyword-container"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <span className="keyword">{name}</span>
      {showTooltip && <div className="keyword-tooltip">{description}</div>}
    </div>
  );
};

function ContextComponent() {
  const location = useLocation();
  const navigate = useNavigate();

  // Obtener el término de búsqueda y las publicaciones iniciales del estado de la ruta
  const initialSearchTerm = location.state?.searchTerm || '';
  const initialPublications = location.state?.publications || [];

  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  const [filteredPublications, setFilteredPublications] = useState(initialPublications);

  // La lógica para filtrar dentro de los resultados
  useEffect(() => {
    if (searchTerm) {
      const results = initialPublications.filter(pub =>
        pub.título.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pub.autor && pub.autor.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (pub.keywords && pub.keywords.some(keyword => keyword.toLowerCase().includes(searchTerm.toLowerCase())))
      );
      setFilteredPublications(results);
    } else {
      setFilteredPublications(initialPublications);
    }
  }, [searchTerm, initialPublications]);

  const handleGoBack = () => navigate('/');
  
  // Lógica para el nuevo buscador en la pantalla de contexto
  const handleContextSearch = (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    
    // Realiza una nueva búsqueda en el JSON completo
    const newResults = allPublications.filter(pub =>
      pub.título.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (pub.autor && pub.autor.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (pub.keywords && pub.keywords.some(keyword => keyword.toLowerCase().includes(searchTerm.toLowerCase())))
    );
    
    // Actualiza el estado local con los nuevos resultados
    setFilteredPublications(newResults);
  };
  
  const contextData = {
    title: "Resultados de la Búsqueda",
    description: "Aquí se muestran los artículos relacionados con tu búsqueda. Puedes explorar los hallazgos clave y usar los filtros para refinar los resultados.",
  };

  return (
    <div className="context-container">
      <div className="search-bar">
        {/*<button className="back-button" onClick={handleGoBack}>
          <span className="back-icon-text">←</span>
        </button>*/}
        <form className="search-form-context" onSubmit={handleContextSearch}> {/* Usamos la nueva función */}
          <img src={nasaLogo} alt="NASA Logo" className="nasa-logo-context" />
          <input
            type="text"
            placeholder="Filtra dentro de los resultados..."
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
        <div className="context-text-content">
          <h2 className="context-title">{contextData.title}</h2>
          <p className="context-description">{contextData.description}</p>
        </div>
        <div className="context-image-container">
          <img src={contextImage} alt="Imagen de contexto" className="context-image" />
        </div>
      </div>

      <div className="related-articles-section">
        <h3 className="section-title">Artículos Relacionados</h3>
        <ul className="articles-list">
          {filteredPublications.length > 0 ? (
            filteredPublications.map((article, index) => (
              <li key={index} className="article-item">
                <p><strong>Título:</strong> {article.título}</p>
                <p><strong>Autor:</strong> {article.autor}</p>
                <p><strong>Año:</strong> {article["año de publicación"]}</p>
                <p className="article-summary">{article["Frase de resumen"]}</p>
                <div className="article-keywords">
                  {article.keywords?.map((keyword, kwIndex) => (
                    <KeywordButton
                      key={kwIndex}
                      name={keyword}
                      description={article["glosario de términos"]?.[keyword] || 'No hay descripción'}
                    />
                  ))}
                </div>
              </li>
            ))
          ) : (
            <p className="no-results-message">No se encontraron artículos que coincidan.</p>
          )}
        </ul>
      </div>
    </div>
  );
}

export default ContextComponent;