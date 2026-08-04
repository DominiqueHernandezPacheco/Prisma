import React from 'react';
import { Routes, Route } from 'react-router-dom';
import SearchPage from './Pages/SearchPage';
import SearchResourceComponent from './components/SearchResourceComponent';
import ArticlePage from './Pages/ArticlePage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<SearchPage />} />
      <Route path="/result" element={<SearchResourceComponent />} />
      <Route path="/article/:pmcid" element={<ArticlePage />} />
    </Routes>
  );
}

export default App;