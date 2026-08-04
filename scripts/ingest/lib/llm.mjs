import { boundText } from './textBudget.mjs';

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5';
const MAX_CHARS = 45000;

const TOOL = {
  name: 'emit_article_analysis',
  description:
    'Registra el análisis estructurado de un artículo científico de biología espacial.',
  input_schema: {
    type: 'object',
    properties: {
      hipotesis: {
        type: 'string',
        description: 'La hipótesis central que el estudio intenta probar, en español, 1-3 frases.',
      },
      metodologia: {
        type: 'string',
        description: 'Resumen de los métodos experimentales usados, en español, 2-4 frases.',
      },
      resultados: {
        type: 'string',
        description: 'Resumen de los resultados/hallazgos principales, en español, 2-4 frases.',
      },
      resumenFrase: {
        type: 'string',
        description: 'Una sola frase (menos de 30 palabras) que resuma el hallazgo clave para lectores no expertos.',
      },
      keywords: {
        type: 'array',
        items: { type: 'string' },
        minItems: 3,
        maxItems: 6,
        description: 'De 3 a 6 palabras clave/técnicas centrales del artículo, en español.',
      },
      glosario: {
        type: 'object',
        additionalProperties: { type: 'string' },
        description: 'Un objeto donde cada key es EXACTAMENTE una de las keywords y el valor es su definición breve en español (1 frase), accesible para no expertos.',
      },
    },
    required: ['hipotesis', 'metodologia', 'resultados', 'resumenFrase', 'keywords', 'glosario'],
  },
};

function boundedFullText(abstract, bodyText) {
  return boundText(`ABSTRACT:\n${abstract}\n\nBODY:\n${bodyText}`, MAX_CHARS);
}

/**
 * Runs a single Claude tool-use call to turn raw article text into the
 * structured fields the frontend expects (hipótesis, metodología, resultados,
 * keywords, glosario). Throws on missing API key or malformed model output —
 * callers decide whether to skip or abort the batch.
 */
export async function extractArticleAnalysis({ title, abstract, bodyText }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY no está definida. Exporta la variable o usa `node --env-file=.env`.'
    );
  }

  const prompt = `Eres un asistente de investigación analizando un artículo científico real de biología espacial (NASA Space Biology / GeneLab).

Título: ${title}

Texto del artículo (abstract + cuerpo, puede estar recortado):
"""
${boundedFullText(abstract, bodyText)}
"""

Analiza el texto y llama a la herramienta emit_article_analysis con el análisis estructurado. Basa TODO en el texto proporcionado, no inventes datos que no estén respaldados por el artículo. Responde en español.`;

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
      tools: [TOOL],
      tool_choice: { type: 'tool', name: TOOL.name },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  const toolUse = data.content?.find((block) => block.type === 'tool_use');
  if (!toolUse) throw new Error('El modelo no devolvió un tool_use block con el análisis.');

  return toolUse.input;
}
