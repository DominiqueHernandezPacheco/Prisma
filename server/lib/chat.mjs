import { createMessage } from './anthropicClient.mjs';
import { fetchArticle } from '../../scripts/ingest/lib/pmc.mjs';
import { boundText } from '../../scripts/ingest/lib/textBudget.mjs';

const CHAT_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5';
const MAX_CONTEXT_CHARS = 45000;

/**
 * Answers a question grounded in one article's full text. The text is only
 * fetched (from the local PMC cache — no re-download after the first time)
 * when a question is actually asked, not preloaded. Head+tail bounding keeps
 * both methods (head) and results/discussion (tail) in view on long articles
 * — a plain head slice was silently dropping the results section.
 */
export async function answerQuestion(pmcid, question, history = []) {
  const article = await fetchArticle(`https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/`);
  const fullText = boundText(`${article.abstract}\n\n${article.bodyText}`, MAX_CONTEXT_CHARS);

  const system = `Eres un asistente que responde preguntas ÚNICAMENTE con base en el texto de este artículo científico. Si la respuesta no está en el texto, dilo claramente en vez de inventar. Responde en español, de forma concisa.\n\nTEXTO DEL ARTÍCULO:\n"""\n${fullText}\n"""`;

  const messages = [
    ...history
      .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && h.content)
      .map((h) => ({ role: h.role, content: h.content })),
    { role: 'user', content: question },
  ];

  return createMessage({ system, messages, maxTokens: 800, model: CHAT_MODEL });
}
