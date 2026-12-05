// POST /api/look (look.result@3): one camera frame and a target in, where it is out. Every call through TrustedRouter.

import { lookPrompt, parseLook } from '@/engine/look';
import type { ApiError, LookDetail, LookRequest, LookResult } from '@/lib/types';

const ROUTER = 'https://api.trustedrouter.com/v1';
const OPENAI = 'https://api.openai.com/v1';
/** TrustedRouter models, fastest first; the next is tried when one fails. The eval decides the order. */
const MODELS = (process.env.LOOK_MODELS ?? 'openai/gpt-5.4-mini,openai/gpt-5.4-nano').split(',').map((m) => m.trim());
/** Last resort so the demo never goes blind: OpenAI directly (reported as "direct:<model>"). */
const DIRECT_MODEL = process.env.LOOK_DIRECT_MODEL ?? 'gpt-5.4-mini';
/** A route that just failed (no credits, no route) is skipped for this long, so looks don't pay for the failure. */
const SKIP_FAILED_MS = 60_000;
const skipUntil = new Map<string, number>();
/** A route that was only slow once is skipped much more briefly: one slow answer shouldn't cost a minute of the good model. */
const SKIP_SLOW_MS = 8_000;
const TIMEOUT_MS = Number(process.env.LOOK_TIMEOUT_MS ?? 6000);
/** How closely the model looks when the app doesn't say. "high" by default: at "low" the picture is shrunk to 512 px and a
 * bottle across a room is about 20 px tall, which the model can't see. LOOK_DETAIL=low puts the old behavior back. */
const DEFAULT_DETAIL: LookDetail = process.env.LOOK_DETAIL === 'low' ? 'low' : 'high';
/** Optional OpenAI service tier (e.g. "priority" for faster answers at a higher price). Unset: not sent. */
const SERVICE_TIER = process.env.LOOK_SERVICE_TIER;
/** Models a request may name (LookRequest.model), so speed and accuracy can be compared on the live server without
 * a redeploy per model. A named model answers alone, with no fallback, so its failures show. */
const ALLOWED_MODELS = new Set(
  (process.env.LOOK_ALLOWED_MODELS ?? 'openai/gpt-5.4-mini,openai/gpt-5.4-nano,openai/gpt-4.1-mini,openai/gpt-4.1-nano,openai/gpt-4o-mini')
    .split(',')
    .map((m) => m.trim()),
);
/** Only the reasoning families take reasoning_effort; the gpt-4 families reject it. */
const takesReasoningEffort = (model: string) => !/gpt-4/.test(model);

const fail = (status: number, error: string) => Response.json({ error } satisfies ApiError, { status });

async function ask(base: string, model: string, key: string, image: string, target: string, detail: LookDetail): Promise<string> {
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model,
      max_completion_tokens: 400,
      ...(takesReasoningEffort(model) ? { reasoning_effort: 'none' } : {}),
      response_format: { type: 'json_object' },
      ...(SERVICE_TIER ? { service_tier: SERVICE_TIER } : {}),
      // TrustedRouter only: run on our own OpenAI key (BYOK), not prepaid credits (the workspace has none).
      ...(base === ROUTER ? { provider: { usage: process.env.LOOK_ROUTER_USAGE ?? 'byok' } } : {}),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: lookPrompt(target) },
            // "high": the model sees the picture at close to full size, which it needs for small or far things.
            // "low": a 512 px version, enough once the thing is close, and quicker.
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail } },
          ],
        },
      ],
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message ?? `HTTP ${res.status}`);
  return data.choices?.[0]?.message?.content ?? '';
}

export async function POST(req: Request): Promise<Response> {
  const started = Date.now();
  const key = process.env.TRUSTEDROUTER_API_KEY;
  if (!key) return fail(500, 'server has no TRUSTEDROUTER_API_KEY');

  const body = (await req.json().catch(() => null)) as LookRequest | null;
  if (!body || typeof body.image !== 'string' || !body.image || typeof body.target !== 'string' || !body.target.trim()) {
    return fail(400, 'body needs image (base64 JPEG) and target');
  }
  const image = body.image.replace(/^data:image\/\w+;base64,/, '');
  const detail: LookDetail = body.detail === 'low' || body.detail === 'high' ? body.detail : DEFAULT_DETAIL;

  const errors: string[] = [];
  const named = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model) ? body.model : null;
  const routes: [string, string, string, string][] = (named ? [named] : MODELS).map((m) => [ROUTER, m, key, m]);
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey && !named) routes.push([OPENAI, DIRECT_MODEL, openaiKey, `direct:${DIRECT_MODEL}`]);
  const live = named ? routes : routes.filter(([, , , name]) => (skipUntil.get(name) ?? 0) < Date.now());
  for (const [base, model, apiKey, name] of live.length ? live : routes) {
    try {
      const raw = await ask(base, model, apiKey, image, body.target.trim(), detail);
      return Response.json(parseLook(raw, name, Date.now() - started) satisfies LookResult);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
      const slow = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      // A model tried by name for a comparison must not knock the app's own route out.
      if (!named) skipUntil.set(name, Date.now() + (slow ? SKIP_SLOW_MS : SKIP_FAILED_MS));
    }
  }
  return fail(502, `look failed: ${errors.join('; ')}`);
}
