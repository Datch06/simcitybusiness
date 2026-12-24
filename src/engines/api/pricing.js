// Prices in USD per million tokens, read on 2026-12-24 from the official pages:
//   https://platform.claude.com/docs/en/about-claude/pricing  (tokens, cache, web search)
//   https://platform.claude.com/docs/en/models/overview       (model ids, default effort)
// Every amount the game shows is an estimate: the invoice of the API provider is what counts.
// Data residency ("inference_geo") and fast mode are never requested, so their multipliers do not apply.

const MTOK = 1_000_000;

export const PRICES = {
  'claude-opus-5-6': [{ input: 4, write5m: 5, write1h: 8, read: 0.2, output: 20 }],
  'claude-sonnet-5-6': [{ input: 2, write5m: 2.5, write1h: 4, read: 0.1, output: 10 }],
  // Priced by prompt length: the second line applies to prompts over 100,000 tokens.
  'claude-haiku-5-5': [
    { input: 0.1, write5m: 0.125, write1h: 0.2, read: 0.01, output: 0.5 },
    { over: 100_000, input: 0.5, write5m: 0.625, write1h: 1, read: 0.05, output: 2.5 },
  ],
};

export const MODELS = Object.keys(PRICES);
export const DEFAULT_MODEL = 'claude-opus-5-6';

export const SEARCH_USD = 10 / 1000;
// The size of search results is not known in advance: this allowance per search is our own guess.
// Once a search of the mission has brought more, the next one sets that much aside.
export const SEARCH_TOKENS = 15_000;

export const rateFor = (model, promptTokens) =>
  PRICES[model].findLast((tier) => !tier.over || promptTokens > tier.over);

export const promptTokens = (usage) =>
  (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);

export function costOf(model, usage = {}) {
  const rate = rateFor(model, promptTokens(usage));
  const written = usage.cache_creation_input_tokens ?? 0;
  const hour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const tokens = (usage.input_tokens ?? 0) * rate.input
    + (written - hour) * rate.write5m + hour * rate.write1h
    + (usage.cache_read_input_tokens ?? 0) * rate.read
    + (usage.output_tokens ?? 0) * rate.output;
  return tokens / MTOK + (usage.server_tool_use?.web_search_requests ?? 0) * SEARCH_USD;
}

// One ordinary job, from the first request to the reading by the chief. Our own guess, made without a
// single real job: it only serves until the player has a few of their own to go by.
const ORDINARY = { input_tokens: 8000, output_tokens: 5000 };

// A job of a trade that searches the web: one with three searches cost 0.39 $ on the default model. It was
// measured only once (2026-12-24, listed in the README), so it is a first figure and nothing more.
const SEARCHING_USD = 0.39;

// For another model, our own assumption: the search fees stay, the rest follows the price of its tokens.
export function guessCost(model, web = false) {
  const ordinary = costOf(model, ORDINARY);
  if (!web) return ordinary;
  const fees = 3 * SEARCH_USD;
  const usd = fees + (SEARCHING_USD - fees) * (ordinary / costOf(DEFAULT_MODEL, ORDINARY));
  return Math.round(usd * 1e6) / 1e6;
}

// The most a request can cost: the whole prompt written to the cache, the whole answer used.
export function worstInput(model, inputTokens, searches = 0, each = 0) {
  const tokens = inputTokens + searches * Math.max(SEARCH_TOKENS, each);
  return (tokens * rateFor(model, tokens).write5m) / MTOK + searches * SEARCH_USD;
}

export const outputPrice = (model, inputTokens) => rateFor(model, inputTokens).output / MTOK;
