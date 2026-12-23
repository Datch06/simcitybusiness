// One paid request: check that its worst case still fits the budgets, send it, count what it cost.
import { costOf, outputPrice, promptTokens, worstInput } from './pricing.js';

export const MAX_TOKENS = 8000;
export const RETRY_TOKENS = 16000;
const MIN_TOKENS = 1500;
// Tool system prompt added by the API (about 290 tokens) plus some margin.
const OVERHEAD = 600;

// An upper bound of the prompt: a token is never shorter than a byte. From the second request on,
// the API has already counted everything but the messages added since.
function inputBound(body, tokens) {
  if (!tokens) return Buffer.byteLength(JSON.stringify(body)) + OVERHEAD;
  return tokens.used + Buffer.byteLength(JSON.stringify(body.messages.slice(tokens.messages))) + OVERHEAD;
}

// -> null when the budget is reached, else { message, maxTokens, capped }
export async function paidRequest({ send, key, meter, signal, body, tokens = null, searches = 0, cap = MAX_TOKENS, floor = MIN_TOKENS }) {
  const input = inputBound(body, tokens);
  const fixed = worstInput(body.model, input, searches);
  const price = outputPrice(body.model, input);
  const maxTokens = Math.min(cap, Math.floor((meter.left() - fixed) / price));
  if (maxTokens < floor) return null;
  const worst = fixed + maxTokens * price;
  const hold = meter.reserve(worst);
  if (!hold) return null;
  // Synchronous, so that the cost of a stopped request is written before the game closes.
  const stopped = () => hold.settle(worst, { estimated: true });
  signal.addEventListener('abort', stopped, { once: true });
  try {
    const message = await send({ key, body: { ...body, max_tokens: maxTokens }, signal });
    hold.settle(costOf(body.model, message.usage));
    return { message, maxTokens, capped: maxTokens < cap };
  } catch (error) {
    hold.settle(error.sent ? worst : 0, { estimated: true });
    throw error;
  } finally {
    signal.removeEventListener('abort', stopped);
  }
}

export const usedTokens = (usage = {}) => promptTokens(usage) + (usage.output_tokens ?? 0);
