import React from 'react';
import { Routes, Route } from 'react-router-dom';
import SearchPage from './pages/SearchPage';
// FIX: Import the component with its correct name
import SearchResourceComponent from './components/SearchResourceComponent';

function App() {
  return (
    <Routes>
      <Route path="/" element={<SearchPage />} />
      {/* FIX: Use the correct component name here */}
      <Route path="/result" element={<SearchResourceComponent />} />
    </Routes>
  );
}

export default App;