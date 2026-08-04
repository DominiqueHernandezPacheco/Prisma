import fs from 'node:fs/promises';
import path from 'node:path';
import { synthesizeOverview } from './overview.mjs';

const CACHE_PATH = path.resolve(process.cwd(), 'data/generated/overviews.json');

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

function cacheKey(query, pmcids) {
  const normalizedQuery = query.trim().toLowerCase();
  const sortedIds = [...pmcids].sort().join(',');
  return `${normalizedQuery}::${sortedIds}`;
}

// Same in-flight pattern as extractionCache — collapses concurrent duplicate
// requests (StrictMode double-effect) into one LLM call before the disk
// write even lands.
const inFlight = new Map();

/**
 * The overview is a pure function of (query, result set) — once generated,
 * re-generating it for the exact same search (e.g. clicking "back" from an
 * article) is wasted tokens. Cached to disk forever, like extractionCache.
 */
export async function getOrCreateOverview(query, pmcids, articles) {
  const key = cacheKey(query, pmcids);

  const cache = await readAll();
  if (cache[key] !== undefined) return { overview: cache[key], cached: true };

  if (inFlight.has(key)) return { overview: await inFlight.get(key), cached: true };

  const generation = synthesizeOverview(query, articles);
  inFlight.set(key, generation);

  try {
    const overview = await generation;
    const freshCache = await readAll();
    freshCache[key] = overview;
    await writeAll(freshCache);
    return { overview, cached: false };
  } finally {
    inFlight.delete(key);
  }
}
