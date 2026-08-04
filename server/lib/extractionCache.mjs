import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchArticle } from '../../scripts/ingest/lib/pmc.mjs';
import { extractArticleAnalysis } from '../../scripts/ingest/lib/llm.mjs';

const CACHE_PATH = path.resolve(process.cwd(), 'data/generated/extractions.json');

async function readAll() {
  try {
    return JSON.parse(await fs.readFile(CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

async function writeAll(map) {
  await fs.mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(map, null, 2), 'utf8');
}

// Two overlapping requests for the same never-before-seen pmcid (React
// StrictMode's double-effect in dev, a double-click, two users landing on the
// same article at once) must not trigger two LLM calls — track in-flight
// generations so the second caller just awaits the first one's result.
const inFlight = new Map();

/**
 * Deep per-article analysis (hipótesis/metodología/resultados/glosario) costs
 * one LLM call — generated only the first time an article is opened, then
 * cached to disk forever (keyed by pmcid) so repeat views are free.
 */
export async function getOrCreateExtraction(pmcid, { título } = {}) {
  const cache = await readAll();
  if (cache[pmcid]) return { ...cache[pmcid], cached: true };

  if (inFlight.has(pmcid)) {
    return { ...(await inFlight.get(pmcid)), cached: true };
  }

  const generation = (async () => {
    const article = await fetchArticle(`https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/`);
    const analysis = await extractArticleAnalysis({
      title: título || article.title,
      abstract: article.abstract,
      bodyText: article.bodyText,
    });

    const glosario = {};
    for (const kw of analysis.keywords) {
      glosario[kw] = analysis.glosario[kw] ?? '';
    }

    const record = {
      pmcid,
      hipótesis: analysis.hipotesis,
      metodología: analysis.metodologia,
      resultados: analysis.resultados,
      'Frase de resumen': analysis.resumenFrase,
      keywords: analysis.keywords,
      'glosario de términos': glosario,
    };

    const freshCache = await readAll();
    freshCache[pmcid] = record;
    await writeAll(freshCache);
    return record;
  })();

  inFlight.set(pmcid, generation);
  try {
    const record = await generation;
    return { ...record, cached: false };
  } finally {
    inFlight.delete(pmcid);
  }
}
