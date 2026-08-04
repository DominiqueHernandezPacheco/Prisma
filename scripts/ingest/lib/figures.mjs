import fs from 'node:fs/promises';
import path from 'node:path';

const EUROPEPMC_URL = 'https://www.ebi.ac.uk/europepmc/webservices/rest';
const CACHE_DIR = path.resolve(process.cwd(), 'data/cache/europepmc');
const MIN_REQUEST_GAP_MS = 350;

let lastRequestAt = 0;

async function throttle() {
  const wait = lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt = Date.now();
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

async function fetchEuropePmcXml(pmcid) {
  const cached = await readCache(pmcid);
  if (cached !== null) return cached;

  await throttle();
  const res = await fetch(`${EUROPEPMC_URL}/${pmcid}/fullTextXML`);
  // Not every PMC article is mirrored on Europe PMC (embargoed/non-OA) — cache
  // the miss as an empty string so we don't re-request it every run.
  const xml = res.ok ? await res.text() : '';
  await writeCache(pmcid, xml);
  return xml;
}

function decodeEntities(str) {
  return str
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripTags(fragment) {
  return decodeEntities(fragment.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts the article's real figures (not stock photos). Europe PMC's
 * fullTextXML embeds `<?cloudpmc-path ...?>` processing instructions on each
 * <graphic> pointing at NCBI's image CDN — the plain NCBI eutils XML (used by
 * lib/pmc.mjs for body text) doesn't carry these, so this is a separate,
 * free, keyless fetch rather than something derivable from the cached XML.
 */
export async function fetchFigures(pmcid, { max = 6 } = {}) {
  const xml = await fetchEuropePmcXml(pmcid);
  if (!xml) return [];

  const figBlocks = [...xml.matchAll(/<fig[^>]*>([\s\S]*?)<\/fig>/g)].map((m) => m[1]);
  const figures = [];

  for (const block of figBlocks) {
    const pathMatch = block.match(/<\?cloudpmc-path\s+([^?]+?)\?>/);
    if (!pathMatch) continue;
    const label = block.match(/<label>([\s\S]*?)<\/label>/)?.[1];
    const captionRaw = block.match(/<caption>([\s\S]*?)<\/caption>/)?.[1];

    figures.push({
      url: `https://cdn.ncbi.nlm.nih.gov/pmc/${pathMatch[1].trim()}`,
      label: label ? stripTags(label) : null,
      caption: captionRaw ? stripTags(captionRaw) : null,
    });

    if (figures.length >= max) break;
  }

  return figures;
}
