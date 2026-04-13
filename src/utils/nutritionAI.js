import { OLLAMA_BASE } from '../constants/api';

const MODEL = 'ministral-3:3b';

/** Structured output schema for Ollama */
const NUTRITION_SCHEMA = {
  type: 'object',
  properties: {
    foodName:           { type: 'string' },
    servingDescription: { type: 'string' },
    estimatedNutrition: {
      type: 'object',
      properties: {
        calories: { type: 'number', minimum: 0 },
        protein:  { type: 'number', minimum: 0 },
        carbs:    { type: 'number', minimum: 0 },
        fat:      { type: 'number', minimum: 0 },
        fiber:    { type: 'number', minimum: 0 },
        sugar:    { type: 'number', minimum: 0 },
        sodium:   { type: 'number', minimum: 0 },
      },
      required: ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'],
    },
    assumptions: { type: 'array', items: { type: 'string' } },
    confidence:  { type: 'integer', minimum: 0, maximum: 100 },
  },
  required: ['foodName', 'servingDescription', 'estimatedNutrition', 'assumptions', 'confidence'],
};

/**
 * Try to parse JSON from the various formats Ollama may return:
 * plain string, markdown code block, or already-parsed object.
 */
const parseOllamaJson = (raw) => {
  if (raw === null || raw === undefined) throw new Error('Empty AI response.');

  if (typeof raw === 'object') return raw;

  if (typeof raw === 'string') {
    // Direct JSON parse
    try { return JSON.parse(raw); } catch { /* fall through */ }

    // Strip markdown code block
    const match = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (match) {
      try { return JSON.parse(match[1]); } catch { /* fall through */ }
    }

    // Extract first {...} block
    const brace = raw.match(/\{[\s\S]*\}/);
    if (brace) {
      try { return JSON.parse(brace[0]); } catch { /* fall through */ }
    }
  }

  throw new Error('Unable to parse AI response. Please try again.');
};

/**
 * Call local Ollama to estimate nutrition for a food item.
 *
 * @param {{ foodName: string, servingQty: string|number, servingUnit: string, notes: string }} params
 * @returns {Promise<{
 *   foodName: string,
 *   servingDescription: string,
 *   estimatedNutrition: { calories, protein, carbs, fat, fiber, sugar, sodium },
 *   assumptions: string[],
 *   confidence: number
 * }>}
 */
export const estimateNutritionWithAI = async ({ foodName, servingQty, servingUnit, notes }) => {
  if (!foodName?.trim()) throw new Error('Food name is required to estimate nutrition.');

  const prompt =
    `You are a certified sports nutrition assistant. Return ONLY valid JSON (no explanation, no code blocks, no markdown).\n\n` +
    `Estimate the nutritional content for:\n` +
    `- Food: ${foodName.trim()}\n` +
    `- Serving: ${servingQty || 1} ${servingUnit || 'g'}` +
    (notes?.trim() ? `\n- Notes: ${notes.trim()}` : '') +
    `\n\nReturn JSON with: foodName, servingDescription, estimatedNutrition ` +
    `(calories, protein, carbs, fat, fiber, sugar, sodium), assumptions (string[]), confidence (0-100).`;

  const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      format: NUTRITION_SCHEMA,
      prompt,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`AI service returned ${res.status}${text ? `: ${text}` : ''}`);
  }

  const data = await res.json();
  // Ollama wraps the model output in `response` as a JSON string
  const raw = data?.response ?? data;
  return parseOllamaJson(raw);
};
