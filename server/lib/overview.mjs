import { createMessage } from './anthropicClient.mjs';

const OVERVIEW_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5';

/**
 * Synthesizes a short overview across a SET of already-indexed search
 * results, using only their abstracts (cheap — no full text, no internet
 * search). This is corpus synthesis, not open-ended research.
 */
export async function synthesizeOverview(query, articles) {
  if (articles.length === 0) return '';

  const corpusText = articles
    .slice(0, 12)
    .map((a, i) => `[${i + 1}] ${a.título} (${a['año de publicación'] || 's/f'})\n${a.abstract}`)
    .join('\n\n');

  const system =
    'Eres un asistente de investigación en biología espacial. Sintetiza SOLO a partir de los abstracts proporcionados — no inventes datos ni asumas que buscaste en internet. Responde en español, en un párrafo de 3 a 5 frases que resuma los hallazgos y temas comunes entre estos artículos.';

  const userText = `Consulta del usuario: "${query}"\n\nArtículos encontrados:\n${corpusText}`;

  return createMessage({
    system,
    messages: [{ role: 'user', content: userText }],
    maxTokens: 500,
    model: OVERVIEW_MODEL,
  });
}
