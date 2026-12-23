// The tool loop of one step. The conversation is only ever appended to.
import { ApiError } from './client.js';
import { MAX_TOKENS, RETRY_TOKENS, paidRequest, usedTokens } from './request.js';
import { webSearch } from './search.js';
import { runTools } from './tools.js';

const MAX_REQUESTS = 25;
const NUDGE = 'Nothing was handed in. Write your work to a file and call "deliver", or call "ask_boss".';

const failed = (reason) => ({ kind: 'failed', reason });

// -> { kind: 'question' | 'delivery', ... } (session.pending then waits for the reply) or { kind: 'failed' }
export async function converse({ session, send, key, meter, dir, signal, onStep }) {
  let cap = MAX_TOKENS;
  let nudged = false;
  const offered = session.tools.some((t) => t.name === 'web_search');
  const search = offered
    ? (query) => webSearch({ send, key, meter, signal, model: session.model, session }, query)
    : null;

  for (let count = 0; count < MAX_REQUESTS; count += 1) {
    if (signal.aborted) throw new ApiError('aborted');
    onStep('thinking', '');
    const body = {
      model: session.model,
      system: session.system,
      tools: session.tools,
      messages: session.messages,
      output_config: { effort: session.effort },
      cache_control: { type: 'ephemeral' },
    };
    const answer = await paidRequest({ send, key, meter, signal, body, cap, tokens: session.tokens });
    if (!answer) return failed('budget');
    const { message, capped } = answer;

    const stop = message.stop_reason;
    if (stop === 'refusal') return failed('refused');
    if (stop === 'model_context_window_exceeded') return failed('too_long');
    if (stop === 'schema_enforcement_failed') return failed('api_error');
    // A cut answer is thrown away, its tool calls with it, and asked again with more room.
    if (stop === 'max_tokens') {
      if (capped) return failed('budget');
      if (cap >= RETRY_TOKENS) return failed('truncated');
      cap = RETRY_TOKENS;
      continue;
    }
    if (!message.content.length) return failed('api_error');
    session.messages.push({ role: 'assistant', content: message.content });
    // The next prompt is what was just counted, plus whatever gets appended from here.
    session.tokens = { used: usedTokens(message.usage), messages: session.messages.length };

    const calls = message.content.filter((b) => b.type === 'tool_use');
    if (calls.length) {
      const { results, end } = await runTools(dir, calls, onStep, search);
      if (end) {
        session.pending = { id: end.id, results };
        return end.outcome;
      }
      session.messages.push({ role: 'user', content: results });
      continue;
    }
    if (nudged) return failed('no_delivery');
    nudged = true;
    session.messages.push({ role: 'user', content: NUDGE });
  }
  return failed('too_many_steps');
}
