import { createMessage } from './anthropicClient.mjs';

const EXPLAIN_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5';

/**
 * Short, cheap definition for a term the user selected on the page — a
 * single small call (low max_tokens), never the full article text.
 */
export async function explainTerm(term, context) {
  const system =
    'Eres un diccionario de biología espacial. Da una definición breve (1-2 frases, español sencillo) del término entre comillas. Si aparece contexto, úsalo para desambiguar. No repitas el término en la respuesta, ve directo a la definición.';

  const userText = context
    ? `Término: "${term}"\n\nContexto donde aparece: "${context}"`
    : `Término: "${term}"`;

  return createMessage({
    system,
    messages: [{ role: 'user', content: userText }],
    maxTokens: 150,
    model: EXPLAIN_MODEL,
  });
}
