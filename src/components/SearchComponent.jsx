import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import '../SearchComponent.css';
import nasaLogo from '../assets/nasaLogo.png';
import lupaBusqueda from '../assets/lupaBusqueda.png';
import { searchArticles } from '../lib/api';

function SearchComponent() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const abortRef = useRef(null);

  useEffect(() => {
    if (searchTerm.trim().length <= 2) {
      setSuggestions([]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const timer = setTimeout(() => {
      searchArticles(searchTerm, { signal: controller.signal })
        .then(({ results }) => setSuggestions(results.slice(0, 7)))
        .catch((err) => {
          if (err.name !== 'AbortError') setSuggestions([]);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    navigate('/result', { state: { searchTerm } });
  };

  // El usuario ya eligió un artículo específico de la lista — vamos directo
  // a su página en vez de repetir la búsqueda por ese título.
  const handleSuggestionClick = (pub) => {
    navigate(`/article/${pub.pmcid}`);
  };

  return (
    <div className="search-container">
      <div className='title-container'>
        <h1>NASA</h1>
        <h3>Biology Knowledge Engine</h3>
      </div>
      <form onSubmit={handleSearch} className="search-form">
        <img src={nasaLogo} alt="NASA Logo" className='nasa-logo'/>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Busca publicaciones de la NASA..."
          className="search-input"
        />
        <button type="submit" className="search-button">
          <img src={lupaBusqueda} alt="Buscar" className='search-icon'/>
        </button>
      </form>
      {suggestions.length > 0 && (
        <ul className="suggestions-list">
          {suggestions.map((pub) => (
            <li key={pub.pmcid} onClick={() => handleSuggestionClick(pub)}>
              {pub.título}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SearchComponent;
