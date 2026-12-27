// One paid request: check that its worst case still fits the budgets, send it, count what it cost.
import { HELD } from '../../core/budget.js';
import { costOf, outputPrice, promptTokens, worstInput } from './pricing.js';

// Room for the reasoning and one whole file. An answer that hits this is lost and paid for, so it is generous:
// only what is really written is billed. https://platform.claude.com/docs/en/api/rate-limits#rate-limits
export const MAX_TOKENS = 16000;
// Below this, an answer would probably be cut: better not to pay for it.
const MIN_TOKENS = 3000;
// Tool system prompt added by the API (about 290 tokens) plus some margin.
const OVERHEAD = 600;

// An upper bound of the prompt: a token is never shorter than a byte. From the second request on,
// the API has already counted everything but the messages added since.
function inputBound(body, tokens) {
  if (!tokens) return Buffer.byteLength(JSON.stringify(body)) + OVERHEAD;
  return tokens.used + Buffer.byteLength(JSON.stringify(body.messages.slice(tokens.messages))) + OVERHEAD;
}

// The most a request with this much room for its answer can cost.
export function worstCase(body, { tokens = null, searches = 0, searchTokens = 0, output = MIN_TOKENS } = {}) {
  const input = inputBound(body, tokens);
  return worstInput(body.model, input, searches, searchTokens) + output * outputPrice(body.model, input);
}

// -> { message, capped } , or when nothing was sent { short: 'budget_mission' | 'budget_day', needUsd },
// or { short: HELD } once all real work is paused: what is on its way ends, nothing more leaves.
export async function paidRequest({ send, key, meter, signal, body, onWait, recheck, tokens = null, searches = 0, searchTokens = 0, cap = MAX_TOKENS, floor = MIN_TOKENS }) {
  if (meter.halted?.()) return { short: HELD };
  const fixed = worstCase(body, { tokens, searches, searchTokens, output: 0 });
  const price = outputPrice(body.model, inputBound(body, tokens));
  const maxTokens = Math.min(cap, Math.floor((meter.left() - fixed) / price));
  const needUsd = fixed + floor * price;
  const short = () => ({ short: meter.shortOf(needUsd), needUsd });
  if (maxTokens < floor) return short();
  const worst = fixed + maxTokens * price;
  const hold = meter.reserve(worst);
  if (!hold) return short();
  // Synchronous, so that the cost of a stopped request is written before the game closes.
  // Nothing is owed only during the wait before another try: at any other moment, a request may be on its way.
  let waiting = false;
  const onWaiting = (now) => { waiting = now; };
  const stopped = () => hold.settle(waiting ? 0 : worst, { estimated: true });
  signal.addEventListener('abort', stopped, { once: true });
  try {
    const message = await send({ key, body: { ...body, max_tokens: maxTokens }, signal, onWait, halted: meter.halted, recheck, onWaiting });
    hold.settle(costOf(body.model, message.usage));
    return { message, capped: maxTokens < cap };
  } catch (error) {
    hold.settle(error.sent ? worst : 0, { estimated: true });
    throw error;
  } finally {
    signal.removeEventListener('abort', stopped);
  }
}

export const usedTokens = (usage = {}) => promptTokens(usage) + (usage.output_tokens ?? 0);
