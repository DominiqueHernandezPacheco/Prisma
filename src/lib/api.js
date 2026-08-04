const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Error ${res.status} en ${path}`);
  }
  return res.json();
}

export function searchArticles(query, { signal } = {}) {
  return request(`/search?q=${encodeURIComponent(query)}`, { signal });
}

export function getOverview(query, pmcids) {
  return request('/overview', {
    method: 'POST',
    body: JSON.stringify({ query, pmcids }),
  });
}

export function getArticle(pmcid) {
  return request(`/articles/${pmcid}`);
}

export function getExtraction(pmcid) {
  return request(`/articles/${pmcid}/extract`);
}

export function getRelatedArticles(pmcid) {
  return request(`/articles/${pmcid}/related`);
}

export function getGraph(pmcids) {
  return request('/graph', {
    method: 'POST',
    body: JSON.stringify({ pmcids }),
  });
}

export function explainTerm(term, context) {
  return request('/explain', {
    method: 'POST',
    body: JSON.stringify({ term, context }),
  });
}

export function sendChatMessage(pmcid, question, history) {
  return request(`/articles/${pmcid}/chat`, {
    method: 'POST',
    body: JSON.stringify({ question, history }),
  });
}
