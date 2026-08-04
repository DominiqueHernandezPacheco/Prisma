// Indexación ligera del corpus completo: título, abstract, autores, año y
// figuras reales — SIN llamadas a LLM. Es la capa barata (gratis) que permite
// buscar por palabra clave localmente antes de gastar tokens en nada.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCsvToObjects } from '../ingest/lib/csv.mjs';
import { fetchArticle } from '../ingest/lib/pmc.mjs';
import { fetchFigures } from '../ingest/lib/figures.mjs';

const PUBLICATION_LIST_URL =
  'https://raw.githubusercontent.com/jgalazka/SB_publications/main/SB_publication_PMC.csv';
const LIST_CACHE_PATH = path.resolve(process.cwd(), 'data/cache/SB_publication_PMC.csv');
const DEFAULT_OUT_PATH = path.resolve(process.cwd(), 'data/index/corpus.json');

function parseArgs(argv) {
  const args = { count: Infinity, offset: 0, out: DEFAULT_OUT_PATH, refreshList: false };
  for (const raw of argv) {
    const [key, value] = raw.replace(/^--/, '').split('=');
    if (key === 'count') args.count = Number(value);
    else if (key === 'offset') args.offset = Number(value);
    else if (key === 'out') args.out = path.resolve(process.cwd(), value);
    else if (key === 'refresh-list') args.refreshList = true;
  }
  return args;
}

async function loadPublicationList({ refreshList }) {
  if (!refreshList) {
    try {
      const cached = await fs.readFile(LIST_CACHE_PATH, 'utf8');
      return parseCsvToObjects(cached);
    } catch {
      // fall through to fetch
    }
  }
  const res = await fetch(PUBLICATION_LIST_URL);
  if (!res.ok) throw new Error(`No se pudo descargar la lista de publicaciones: HTTP ${res.status}`);
  const csv = await res.text();
  await fs.mkdir(path.dirname(LIST_CACHE_PATH), { recursive: true });
  await fs.writeFile(LIST_CACHE_PATH, csv, 'utf8');
  return parseCsvToObjects(csv);
}

async function loadExisting(outPath) {
  try {
    return JSON.parse(await fs.readFile(outPath, 'utf8'));
  } catch {
    return [];
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log(`Indexación: count=${args.count} offset=${args.offset} out=${args.out}`);

  const list = await loadPublicationList(args);
  const end = Number.isFinite(args.count) ? args.offset + args.count : undefined;
  const slice = list.slice(args.offset, end);
  if (slice.length === 0) {
    console.log('No hay artículos en ese rango de la lista.');
    return;
  }

  const existing = await loadExisting(args.out);
  const byPmcid = new Map(existing.map((r) => [r.pmcid, r]));

  let ok = 0;
  let skipped = 0;
  let failed = 0;

  for (const [i, entry] of slice.entries()) {
    const label = `[${i + 1}/${slice.length}] ${entry.Title}`;
    try {
      const article = await fetchArticle(entry.Link);
      if (byPmcid.has(article.pmcid)) {
        skipped++;
        continue;
      }

      const figures = await fetchFigures(article.pmcid);
      byPmcid.set(article.pmcid, {
        pmcid: article.pmcid,
        título: article.title || entry.Title,
        autor:
          article.authors.length > 1
            ? `${article.authors[0]} et al.`
            : article.authors[0] || 'Autor no especificado',
        'año de publicación': article.year,
        abstract: article.abstract,
        'link artículo —': article.doi ? `https://doi.org/${article.doi}` : article.sourceUrl,
        figuras: figures,
      });
      ok++;
      if (ok % 10 === 0) console.log(`${label} -> OK (${ok} indexados hasta ahora)`);
    } catch (err) {
      failed++;
      console.error(`${label} -> ERROR: ${err.message}`);
    }
  }

  const result = [...byPmcid.values()];
  await fs.mkdir(path.dirname(args.out), { recursive: true });
  await fs.writeFile(args.out, JSON.stringify(result, null, 2), 'utf8');
  console.log(`\nListo. ok=${ok} omitidos(ya indexados)=${skipped} fallidos=${failed}`);
  console.log(`Índice total acumulado: ${result.length} artículos en ${args.out}`);
}

main().catch((err) => {
  console.error('Fallo fatal de indexación:', err);
  process.exit(1);
});
