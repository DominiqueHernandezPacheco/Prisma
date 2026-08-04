# Prisma — NASA Space Biology Knowledge Engine

Built for **NASA Space Apps 2025** ("Build a Space Biology Knowledge Engine"). Prisma turns 572 real NASA/PMC space biology publications into a searchable, explorable knowledge base: full-text search, an LLM-generated synthesis per query, a similarity graph linking related articles, on-demand deep analysis per paper (hypothesis / methodology / results), the paper's real figures, a Q&A chat grounded in the article text, and click-to-explain for any term on the page.

Live demo aside, the point of this repo is the **architecture**: real data, real LLM calls, but designed so that browsing the corpus and running searches costs nothing, and every LLM call that *does* happen is generated once and cached forever.

## How it's put together

```
Prisma/
├─ scripts/
│  ├─ ingest/          one-off CLI: full-text ingest + LLM extraction (batch demo/testing tool)
│  └─ index/            builds the searchable corpus index — no LLM, $0
├─ server/               Express API — the only thing allowed to hold the Anthropic API key
│  └─ lib/                search, on-demand extraction, overview synthesis, similarity graph,
│                          chat, term explainer — each with its own disk cache
├─ data/
│  ├─ index/corpus.json   committed — the searchable corpus (title, abstract, real figures)
│  ├─ generated/          gitignored — runtime LLM caches, grows as the app is used
│  └─ cache/               gitignored — raw PMC/Europe PMC XML, ~100MB+, fully regenerable
└─ src/                   Vite + React 19 frontend
```

**Data source:** the 572-article corpus comes from [`jgalazka/SB_publications`](https://github.com/jgalazka/SB_publications) (NASA's own curated list of open-access space biology papers) with full text pulled from PubMed Central via NCBI's public E-utilities, and real figure images resolved through Europe PMC's `fullTextXML` endpoint (NCBI's classic API doesn't expose the image CDN paths). No API key needed for any of that — it's all free, public data.

### Why it's (almost) free to run

| Layer | Cost | Why |
|---|---|---|
| Corpus indexing (`npm run index`) | $0 | Metadata + real figures only, no LLM |
| Full-text search, similarity graph, card keywords | $0 | Local TF-IDF cosine similarity — no embeddings API |
| Per-query overview synthesis | 1 Haiku call **ever**, per unique (query, result set) | Cached to disk — clicking "back" or repeating a search never re-calls the LLM |
| Per-article deep analysis (hypothesis/methodology/results) | 1 Haiku call **ever**, per article | Only generated the first time someone opens that article; cached forever after |
| Chat / "explain this term" | 1 short Haiku call per message/term | The only genuinely per-interaction cost, and it's a cheap model with a small prompt |

Every LLM-backed endpoint in `server/lib/` follows the same pattern: check a disk cache keyed by the inputs → if missing, generate once, dedupe concurrent identical requests (so React's dev-mode double-render never doubles the bill) → write to cache → serve.

## Running it locally

```bash
npm install
cp .env.example .env        # add your ANTHROPIC_API_KEY (get one at console.anthropic.com)
npm run server               # backend on :3001 — reads data/index/corpus.json (already committed)
npm run dev                  # frontend on :5173, proxies /api to the server
```

You don't need to run the indexer — `data/index/corpus.json` is committed so the app works immediately after a clone. Only re-run `npm run index` if you want to refresh the corpus or add more articles.

## Scripts

| Command | What it does | Cost |
|---|---|---|
| `npm run dev` | Vite dev server | — |
| `npm run build` / `npm run preview` | Production build | — |
| `npm run server` | Express API (search, chat, extraction, graph, explain) | — |
| `npm run index` | (Re)builds `data/index/corpus.json` from the public PMC/Europe PMC corpus | $0 |
| `npm run ingest -- --count=N` | Batch demo: fetch N articles and run the full LLM extraction upfront (superseded by the on-demand flow in `server/`, kept as a standalone testing tool) | ~1 Haiku call per article |
| `npm run lint` | ESLint | — |

## Frontend

- **Search** (`/`) — live suggestions from the local index as you type.
- **Results** (`/result`) — result cards with locally-extracted keywords, an LLM synthesis of the result set, and a draggable force-directed graph showing how the results relate to each other.
- **Article** (`/article/:pmcid`) — abstract, on-demand hypothesis/methodology/results with a glossary, the article's real figures in a lightbox gallery (arrow-key navigation, full captions), a similarity graph of related articles, a floating chat widget scoped to that article's full text, and select-any-text-to-get-a-definition.

Built with React 19, React Router, and the `force-graph` canvas library (its React wrapper doesn't work under React 19, so the graph is driven imperatively from a single `useEffect`). Theming follows a validated dark, accessible categorical palette — see `src/index.css` for the token set.
