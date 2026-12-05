// POST /api/look (look.result@1): one camera frame and a target in, where it is out. Every call through TrustedRouter.

import { lookPrompt, parseLook } from '@/engine/look';
import type { ApiError, LookRequest, LookResult } from '@/lib/types';

const ROUTER = 'https://api.trustedrouter.com/v1';
const OPENAI = 'https://api.openai.com/v1';
/** TrustedRouter models, fastest first; the next is tried when one fails. The eval decides the order. */
const MODELS = (process.env.LOOK_MODELS ?? 'openai/gpt-5.4-mini,openai/gpt-5.4-nano').split(',').map((m) => m.trim());
/** Last resort so the demo never goes blind: OpenAI directly (reported as "direct:<model>"). */
const DIRECT_MODEL = process.env.LOOK_DIRECT_MODEL ?? 'gpt-5.4-mini';
/** A route that just failed (no credits, no route) is skipped for this long, so looks don't pay for the failure. */
const SKIP_FAILED_MS = 60_000;
const skipUntil = new Map<string, number>();
const TIMEOUT_MS = Number(process.env.LOOK_TIMEOUT_MS ?? 6000);

const fail = (status: number, error: string) => Response.json({ error } satisfies ApiError, { status });

async function ask(base: string, model: string, key: string, image: string, target: string): Promise<string> {
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model,
      max_completion_tokens: 400,
      reasoning_effort: 'none',
      response_format: { type: 'json_object' },
      // TrustedRouter only: run on our own OpenAI key (BYOK), not prepaid credits (the workspace has none).
      ...(base === ROUTER ? { provider: { usage: process.env.LOOK_ROUTER_USAGE ?? 'byok' } } : {}),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: lookPrompt(target) },
            // "low" detail: the model sees a 512 px version, which is enough for coarse answers and much faster.
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'low' } },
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

  const errors: string[] = [];
  const routes: [string, string, string, string][] = MODELS.map((m) => [ROUTER, m, key, m]);
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) routes.push([OPENAI, DIRECT_MODEL, openaiKey, `direct:${DIRECT_MODEL}`]);
  const live = routes.filter(([, , , name]) => (skipUntil.get(name) ?? 0) < Date.now());
  for (const [base, model, apiKey, name] of live.length ? live : routes) {
    try {
      const raw = await ask(base, model, apiKey, image, body.target.trim());
      return Response.json(parseLook(raw, name, Date.now() - started) satisfies LookResult);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
      skipUntil.set(name, Date.now() + SKIP_FAILED_MS);
    }
  }
  return fail(502, `look failed: ${errors.join('; ')}`);
}
