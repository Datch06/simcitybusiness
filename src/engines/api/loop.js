// The tool loop of one step. The conversation is only ever appended to.
import { ApiError } from './client.js';
import { ToolError } from './files.js';
import { ALMOST_SPENT, CUT, NUDGE } from './prompt.js';
import { MAX_TOKENS, paidRequest, usedTokens, worstCase } from './request.js';
import { webSearch } from './search.js';
import { runTools } from './tools.js';

const MAX_REQUESTS = 25;

const failed = (reason, more = {}) => ({ kind: 'failed', reason, ...more });

// `save` writes the conversation, `review` has the chief read a delivery.
// -> { kind: 'question' | 'delivery', ... } (session.pending then waits for the reply) or { kind: 'failed' }
// `halt: { reason, waitMs }` with a question or a delivery: a request made on the way met a wall.
export async function converse({ session, send, key, meter, dir, attached, opened, signal, onStep, onWait, save, review }) {
  let nudged = false;
  let cut = false;
  // A search that meets a wall does not throw away the answer that asked for it, already paid: the step stops after it.
  let stopped = null;
  const searchOnce = async (query) => {
    const missed = new ToolError('The search was not made. Search again if you still need it.');
    if (stopped) throw missed;
    try {
      return await webSearch({ send, key, meter, signal, onWait, model: session.model, session }, query);
    } catch (error) {
      if (!(error instanceof ApiError) || error.code === 'aborted') throw error;
      stopped = { reason: error.code, waitMs: error.waitMs };
      throw missed;
    }
  };
  const search = session.tools.some((t) => t.name === 'web_search') ? searchOnce : null;
  const say = (content) => {
    session.messages.push({ role: 'user', content });
    save();
  };

  // Hands the end of the step over, or gives the chief's remarks back to the employee: then null.
  async function finish({ id, results, outcome }) {
    let read = null;
    if (outcome.kind === 'delivery') {
      if (!session.ready) {
        session.ready = { id, results, outcome };
        save();
      }
      read = await review(outcome, stopped);
      session.ready = null;
      if (read?.verdict === 'back') {
        session.sentBack = read.told;
        say([...results, { type: 'tool_result', tool_use_id: id, content:
          `Your chief read it before the boss and asks for changes:\n${read.note}\nChange the files, then call "deliver" again. `
          + 'The boss never saw this first version: the summary and "to_check" speak of the final one only, not of what was changed.' }]);
        return null;
      }
    } else session.asked += 1;
    session.pending = { id, results };
    const { halt = stopped, ...seen } = read ?? {};
    return { ...outcome, ...(read && { review: seen }), ...(halt && { halt }) };
  }

  for (let count = 0; count < MAX_REQUESTS; count += 1) {
    if (signal.aborted) throw new ApiError('aborted');
    if (session.ready) {
      const end = await finish(session.ready);
      if (end) return end;
    }
    onStep('thinking', '');
    const body = {
      model: session.model,
      system: session.system,
      tools: session.tools,
      messages: session.messages,
      output_config: { effort: session.effort },
      cache_control: { type: 'ephemeral' },
    };
    // A folder closed since it was read: what was not sent yet stays here, at the first try as after a wait.
    const recheck = () => opened?.shut(session.messages.at(-1).content);
    const { message, capped, short, needUsd } = await paidRequest({ send, key, meter, signal, onWait, recheck, body, tokens: session.tokens });
    if (short) return failed(short, { needUsd });

    const stop = message.stop_reason;
    if (stop === 'refusal') return failed('refused');
    if (stop === 'model_context_window_exceeded') return failed('too_long');
    if (stop === 'schema_enforcement_failed') return failed('api_error');
    // A cut answer is thrown away, its tool calls with it: half a file is worth nothing.
    if (stop === 'max_tokens') {
      // It ran into the budget, not into our own limit.
      if (capped) {
        const whole = worstCase(body, { tokens: session.tokens, output: MAX_TOKENS });
        return failed(meter.shortOf(whole), { needUsd: whole });
      }
      if (cut) return failed('truncated');
      cut = true;
      say(CUT);
      continue;
    }
    if (!message.content.length) return failed('api_error');
    session.messages.push({ role: 'assistant', content: message.content });
    // The next prompt is what was just counted, plus whatever gets appended from here.
    session.tokens = { used: usedTokens(message.usage), messages: session.messages.length };

    const calls = message.content.filter((b) => b.type === 'tool_use');
    if (calls.length) {
      const { results, end } = await runTools(dir, calls, onStep, { search, asked: session.asked, attached, opened });
      if (end) {
        const done = await finish({ id: end.id, results, outcome: end.outcome });
        if (done) return done;
        continue;
      }
      // Better a piece with holes, clearly marked, than money spent and nothing to show.
      const next = worstCase({ ...body, messages: [...session.messages, { role: 'user', content: results }] }, { tokens: session.tokens });
      const last = !session.warned && meter.left() < 2 * next;
      session.warned ||= last;
      say(last ? [...results, { type: 'text', text: ALMOST_SPENT }] : results);
      if (stopped) return failed(stopped.reason, { waitMs: stopped.waitMs });
      continue;
    }
    if (nudged) {
      save();
      return failed('no_delivery');
    }
    nudged = true;
    say(NUDGE);
  }
  return failed('too_many_steps');
}
