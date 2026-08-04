import fs from 'node:fs/promises';
import path from 'node:path';

const EFETCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi';
const CACHE_DIR = path.resolve(process.cwd(), 'data/cache/pmc');
// NCBI asks for <=3 req/s without an API key.
const MIN_REQUEST_GAP_MS = 400;

let lastRequestAt = 0;

async function throttle() {
  const wait = lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt = Date.now();
}

export function extractPmcId(link) {
  const match = String(link).match(/PMC(\d+)/i);
  return match ? `PMC${match[1]}` : null;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(str) {
  return str
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => ENTITIES[name]);
}

function stripTags(xmlFragment) {
  return decodeEntities(
    xmlFragment
      .replace(/<(p|title|sec|break|list-item)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

function grabFirst(xml, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1] : null;
}

function grabAll(xml, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'gi');
  return [...xml.matchAll(re)].map((m) => m[1]);
}

function parseAuthors(xml) {
  const contribs = grabAll(xml, 'contrib');
  const names = [];
  for (const contrib of contribs) {
    const surname = grabFirst(contrib, 'surname');
    const given = grabFirst(contrib, 'given-names');
    if (surname) names.push(stripTags([given, surname].filter(Boolean).join(' ')));
  }
  return names;
}

function parseYear(xml) {
  const pubDates = grabAll(xml, 'pub-date');
  for (const block of [...pubDates, xml]) {
    const y = grabFirst(block, 'year');
    if (y && /^\d{4}$/.test(y.trim())) return Number(y.trim());
  }
  return null;
}

function parseDoi(xml) {
  const m = xml.match(/<article-id[^>]*pub-id-type="doi"[^>]*>([\s\S]*?)<\/article-id>/i);
  return m ? decodeEntities(m[1]).trim() : null;
}

async function readCache(pmcid) {
  try {
    return await fs.readFile(path.join(CACHE_DIR, `${pmcid}.xml`), 'utf8');
  } catch {
    return null;
  }
}

async function writeCache(pmcid, xml) {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(CACHE_DIR, `${pmcid}.xml`), xml, 'utf8');
}

async function fetchRawXml(pmcid) {
  const cached = await readCache(pmcid);
  if (cached) return cached;

  await throttle();
  const url = `${EFETCH_URL}?db=pmc&id=${pmcid}&rettype=xml&tool=prisma-space-biology-ingest&email=ingest@example.com`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`efetch failed for ${pmcid}: HTTP ${res.status}`);
  const xml = await res.text();
  if (!xml.includes('<article')) {
    throw new Error(`efetch returned no <article> for ${pmcid} (may be embargoed or withdrawn)`);
  }
  await writeCache(pmcid, xml);
  return xml;
}

/**
 * Fetches and lightly parses a PMC article's full text via NCBI EFetch (JATS XML).
 * Body text is tag-stripped rather than fully DOM-parsed since JATS <sec> nesting
 * doesn't matter for LLM-context purposes — only readable plain text does.
 */
export async function fetchArticle(pmcLink) {
  const pmcid = extractPmcId(pmcLink);
  if (!pmcid) throw new Error(`Could not extract a PMC id from link: ${pmcLink}`);

  const xml = await fetchRawXml(pmcid);

  const titleRaw = grabFirst(xml, 'article-title');
  const abstractRaw = grabFirst(xml, 'abstract');
  const bodyRaw = grabFirst(xml, 'body');

  return {
    pmcid,
    sourceUrl: `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/`,
    title: titleRaw ? stripTags(titleRaw) : null,
    abstract: abstractRaw ? stripTags(abstractRaw) : '',
    bodyText: bodyRaw ? stripTags(bodyRaw) : '',
    authors: parseAuthors(xml),
    year: parseYear(xml),
    doi: parseDoi(xml),
  };
}
