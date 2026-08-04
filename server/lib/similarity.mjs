import { getAllArticles } from './corpusStore.mjs';

// Related-articles graph via local TF-IDF cosine similarity — no embeddings
// API, no LLM call, computed once in memory and reused across requests.
const STOPWORDS = new Set([
  'the', 'a', 'an', 'of', 'and', 'in', 'to', 'is', 'was', 'were', 'are', 'for',
  'on', 'with', 'by', 'that', 'this', 'these', 'those', 'as', 'at', 'from',
  'it', 'its', 'be', 'which', 'or', 'we', 'our', 'their', 'can', 'has',
  'have', 'had', 'not', 'but', 'also', 'than', 'into', 'using', 'used',
  'study', 'studies', 'results', 'result', 'showed', 'show', 'shown',
  'significant', 'significantly', 'effect', 'effects', 'between', 'after',
  'during', 'both', 'may', 'been', 'de', 'la', 'el', 'los', 'las', 'un',
  'una', 'y', 'en', 'que', 'se', 'del', 'por', 'para', 'su', 'sus',
]);

const DIACRITICS = new RegExp('[\\u0300-\\u036f]', 'g');

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function buildVectors(articles) {
  const docTermFreqs = articles.map((article) => {
    const tokens = tokenize(`${article.título} ${article.título} ${article.abstract}`);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { pmcid: article.pmcid, tf, length: tokens.length || 1 };
  });

  const docFreq = new Map();
  for (const { tf } of docTermFreqs) {
    for (const term of tf.keys()) docFreq.set(term, (docFreq.get(term) || 0) + 1);
  }

  const n = articles.length;
  const idf = new Map();
  for (const [term, df] of docFreq) idf.set(term, Math.log((n + 1) / (df + 1)) + 1);

  return docTermFreqs.map(({ pmcid, tf, length }) => {
    const vec = new Map();
    let normSq = 0;
    for (const [term, freq] of tf) {
      const weight = (freq / length) * (idf.get(term) || 0);
      vec.set(term, weight);
      normSq += weight * weight;
    }
    return { pmcid, vec, norm: Math.sqrt(normSq) };
  });
}

function cosine(a, b) {
  if (a.norm === 0 || b.norm === 0) return 0;
  const [small, big] = a.vec.size < b.vec.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [term, weight] of small.vec) {
    const other = big.vec.get(term);
    if (other) dot += weight * other;
  }
  return dot / (a.norm * b.norm);
}

let indexCache = { length: 0, vectors: [] };

async function getVectors() {
  const articles = await getAllArticles();
  if (indexCache.length !== articles.length) {
    indexCache = { length: articles.length, vectors: buildVectors(articles) };
  }
  return indexCache.vectors;
}

export async function getRelatedArticles(pmcid, { limit = 6 } = {}) {
  const vectors = await getVectors();
  const target = vectors.find((v) => v.pmcid === pmcid);
  if (!target) return [];

  return vectors
    .filter((v) => v.pmcid !== pmcid)
    .map((v) => ({ pmcid: v.pmcid, similarity: cosine(target, v) }))
    .filter((r) => r.similarity > 0.03)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}

/**
 * Top TF-IDF terms per article — a free, instant stand-in for "keywords" on
 * search-result cards. Not curated like the on-demand LLM glossary (which
 * still only runs when someone opens the article), just the highest-weight
 * terms in that article's own vector, reusing the graph's existing index.
 */
export async function getTopTermsForArticles(pmcids, { limit = 5 } = {}) {
  const vectors = await getVectors();
  const byId = new Map(vectors.map((v) => [v.pmcid, v]));

  const result = {};
  for (const pmcid of pmcids) {
    const v = byId.get(pmcid);
    result[pmcid] = v
      ? [...v.vec.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, limit)
          .map(([term]) => term)
      : [];
  }
  return result;
}

/**
 * Pairwise similarity among a specific set of articles (a search result
 * set) — the edges for a "how do these results relate to each other" graph.
 */
export async function getGraphForArticles(pmcids, { threshold = 0.05 } = {}) {
  const vectors = await getVectors();
  const subset = vectors.filter((v) => pmcids.includes(v.pmcid));

  const links = [];
  for (let i = 0; i < subset.length; i++) {
    for (let j = i + 1; j < subset.length; j++) {
      const similarity = cosine(subset[i], subset[j]);
      if (similarity >= threshold) {
        links.push({ source: subset[i].pmcid, target: subset[j].pmcid, similarity });
      }
    }
  }
  return links;
}
