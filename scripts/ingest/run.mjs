import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCsvToObjects } from './lib/csv.mjs';
import { fetchArticle } from './lib/pmc.mjs';
import { extractArticleAnalysis } from './lib/llm.mjs';

const PUBLICATION_LIST_URL =
  'https://raw.githubusercontent.com/jgalazka/SB_publications/main/SB_publication_PMC.csv';
const LIST_CACHE_PATH = path.resolve(process.cwd(), 'data/cache/SB_publication_PMC.csv');
const DEFAULT_OUT_PATH = path.resolve(process.cwd(), 'data/generated/publications.json');

function parseArgs(argv) {
  const args = { count: 5, offset: 0, out: DEFAULT_OUT_PATH, refreshList: false };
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
    const raw = await fs.readFile(outPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function toAppSchema({ pmcid, sourceUrl, title, abstract, authors, year, doi }, analysis) {
  const glosario = {};
  for (const kw of analysis.keywords) {
    glosario[kw] = analysis.glosario[kw] ?? '';
  }

  return {
    título: title,
    autor: authors.length > 1 ? `${authors[0]} et al.` : authors[0] || 'Autor no especificado',
    'año de publicación': year,
    keywords: analysis.keywords,
    resultados: analysis.resultados,
    abstract,
    'artículos relacionados —grafo': [],
    hipótesis: analysis.hipotesis,
    metodología: analysis.metodologia,
    'Frase de resumen': analysis.resumenFrase,
    'link artículo —': doi ? `https://doi.org/${doi}` : sourceUrl,
    'glosario de términos': glosario,
    'link a imagenes': '',
    // Trazabilidad de la ingesta automática — no usados por la UI actual.
    pmcid,
    fuenteIngesta: 'NASA OSDR / PubMed Central (ingesta automática)',
  };
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      'ANTHROPIC_API_KEY no está definida. Copia .env.example a .env, agrega tu key, y corre con `node --env-file=.env scripts/ingest/run.mjs`.'
    );
  }

  const args = parseArgs(process.argv.slice(2));
  console.log(`Ingesta: count=${args.count} offset=${args.offset} out=${args.out}`);

  const list = await loadPublicationList(args);
  const slice = list.slice(args.offset, args.offset + args.count);
  if (slice.length === 0) {
    console.log('No hay artículos en ese rango de la lista.');
    return;
  }

  const existing = await loadExisting(args.out);
  const seenPmcIds = new Set(existing.map((a) => a.pmcid).filter(Boolean));

  const results = [...existing];
  let ok = 0;
  let skipped = 0;
  let failed = 0;

  for (const [i, entry] of slice.entries()) {
    const label = `[${i + 1}/${slice.length}] ${entry.Title}`;
    try {
      const article = await fetchArticle(entry.Link);
      if (seenPmcIds.has(article.pmcid)) {
        console.log(`${label} -> ya ingerido (${article.pmcid}), se omite`);
        skipped++;
        continue;
      }

      console.log(`${label} -> texto obtenido (${article.pmcid}), extrayendo con LLM...`);
      const analysis = await extractArticleAnalysis({
        title: article.title || entry.Title,
        abstract: article.abstract,
        bodyText: article.bodyText,
      });

      const record = toAppSchema(
        { ...article, title: article.title || entry.Title },
        analysis
      );
      results.push(record);
      seenPmcIds.add(article.pmcid);
      ok++;
      console.log(`${label} -> OK`);
    } catch (err) {
      failed++;
      console.error(`${label} -> ERROR: ${err.message}`);
    }
  }

  await fs.mkdir(path.dirname(args.out), { recursive: true });
  await fs.writeFile(args.out, JSON.stringify(results, null, 2), 'utf8');
  console.log(`\nListo. ok=${ok} omitidos=${skipped} fallidos=${failed}`);
  console.log(`Escrito en ${args.out} (total acumulado: ${results.length})`);
}

main().catch((err) => {
  console.error('Fallo fatal de ingesta:', err);
  process.exit(1);
});
