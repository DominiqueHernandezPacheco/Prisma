import fs from 'node:fs/promises';
import path from 'node:path';

const INDEX_PATH = path.resolve(process.cwd(), 'data/index/corpus.json');
// The index is rebuilt by `npm run index` while the server may already be
// running — reload periodically instead of requiring a restart.
const RELOAD_INTERVAL_MS = 30_000;

let cache = null;
let cachedAt = 0;

async function loadCorpus() {
  const now = Date.now();
  if (cache && now - cachedAt < RELOAD_INTERVAL_MS) return cache;
  try {
    cache = JSON.parse(await fs.readFile(INDEX_PATH, 'utf8'));
  } catch {
    cache = [];
  }
  cachedAt = now;
  return cache;
}

const COMBINING_DIACRITICS = new RegExp('[\\u0300-\\u036f]', 'g');

function normalize(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_DIACRITICS, '');
}

function scoreArticle(article, terms) {
  const title = normalize(article.título);
  const haystack = `${title} ${normalize(article.abstract)}`;
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 3;
    score += haystack.split(term).length - 1;
  }
  return score;
}

export async function searchCorpus(query, { limit = 20 } = {}) {
  const corpus = await loadCorpus();
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  return corpus
    .map((article) => ({ article, score: scoreArticle(article, terms) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.article);
}

export async function getArticleByPmcid(pmcid) {
  const corpus = await loadCorpus();
  return corpus.find((a) => a.pmcid === pmcid) || null;
}

export async function corpusSize() {
  return (await loadCorpus()).length;
}

export async function getAllArticles() {
  return loadCorpus();
}
