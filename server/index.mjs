import express from 'express';
import { searchCorpus, getArticleByPmcid, corpusSize } from './lib/corpusStore.mjs';
import { getOrCreateExtraction } from './lib/extractionCache.mjs';
import { getOrCreateOverview } from './lib/overviewCache.mjs';
import { answerQuestion } from './lib/chat.mjs';
import { getRelatedArticles, getGraphForArticles, getTopTermsForArticles } from './lib/similarity.mjs';
import { explainTerm } from './lib/explain.mjs';

const app = express();
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true, corpusSize: await corpusSize() });
});

app.get('/api/search', async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (!query) return res.status(400).json({ error: 'Falta el parámetro q' });

  try {
    const results = await searchCorpus(query, { limit: 20 });
    const keywordsByPmcid = await getTopTermsForArticles(results.map((r) => r.pmcid));
    const enriched = results.map((r) => ({ ...r, keywords: keywordsByPmcid[r.pmcid] || [] }));
    res.json({ query, count: enriched.length, results: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/overview', async (req, res) => {
  const { query, pmcids } = req.body || {};
  if (!query || !Array.isArray(pmcids)) {
    return res.status(400).json({ error: 'Se requiere { query, pmcids: [] }' });
  }

  try {
    const articles = (await Promise.all(pmcids.map(getArticleByPmcid))).filter(Boolean);
    const { overview } = await getOrCreateOverview(query, pmcids, articles);
    res.json({ overview });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/graph', async (req, res) => {
  const { pmcids } = req.body || {};
  if (!Array.isArray(pmcids) || pmcids.length === 0) {
    return res.status(400).json({ error: 'Se requiere { pmcids: [] }' });
  }
  try {
    const links = await getGraphForArticles(pmcids);
    res.json({ links });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/articles/:pmcid', async (req, res) => {
  const article = await getArticleByPmcid(req.params.pmcid);
  if (!article) return res.status(404).json({ error: 'Artículo no encontrado en el índice' });
  res.json(article);
});

app.get('/api/articles/:pmcid/related', async (req, res) => {
  const { pmcid } = req.params;
  try {
    const scored = await getRelatedArticles(pmcid, { limit: 6 });
    const related = (
      await Promise.all(
        scored.map(async (r) => {
          const article = await getArticleByPmcid(r.pmcid);
          return article ? { ...article, similarity: r.similarity } : null;
        })
      )
    ).filter(Boolean);
    res.json({ related });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/articles/:pmcid/extract', async (req, res) => {
  const { pmcid } = req.params;

  try {
    const article = await getArticleByPmcid(pmcid);
    const extraction = await getOrCreateExtraction(pmcid, { título: article?.título });
    res.json(extraction);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/articles/:pmcid/chat', async (req, res) => {
  const { pmcid } = req.params;
  const { question, history } = req.body || {};
  if (!question) return res.status(400).json({ error: 'Falta "question"' });

  try {
    const answer = await answerQuestion(pmcid, question, history || []);
    res.json({ answer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Selection can fire the same explain request twice in quick succession
// (a double-click artifact) — dedupe like the other on-demand endpoints.
const explainInFlight = new Map();

app.post('/api/explain', async (req, res) => {
  const { term, context } = req.body || {};
  const cleanTerm = String(term || '').trim().slice(0, 200);
  if (!cleanTerm) return res.status(400).json({ error: 'Falta "term"' });

  const key = `${cleanTerm}::${(context || '').slice(0, 200)}`;

  try {
    if (!explainInFlight.has(key)) {
      const generation = explainTerm(cleanTerm, context);
      generation.finally(() => explainInFlight.delete(key));
      explainInFlight.set(key, generation);
    }
    const explanation = await explainInFlight.get(key);
    res.json({ term: cleanTerm, explanation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Prisma API escuchando en http://localhost:${PORT}`);
});
