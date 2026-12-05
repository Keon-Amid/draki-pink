// POST /api/transcribe (ask.target@1): speech in, what to find out. OpenAI speech to text, then plain rules.

import { parseTarget } from '@/engine/target';
import type { ApiError, AskRequest, AskResult } from '@/lib/types';

const MODEL = process.env.TRANSCRIBE_MODEL ?? 'gpt-4o-mini-transcribe';

const fail = (status: number, error: string) => Response.json({ error } satisfies ApiError, { status });

/** OpenAI picks the decoder from the file name, so name it after the bytes (WAV per contract; the phone may send m4a). */
function fileName(bytes: Uint8Array): string {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === 'RIFF') return 'ask.wav';
  if (ascii(4, 8) === 'ftyp') return 'ask.m4a';
  if (ascii(0, 4) === 'OggS') return 'ask.ogg';
  if (ascii(0, 4) === '\x1aE\xdf\xa3') return 'ask.webm';
  return 'ask.mp3';
}

export async function POST(req: Request): Promise<Response> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return fail(500, 'server has no OPENAI_API_KEY');

  const body = (await req.json().catch(() => null)) as AskRequest | null;
  if (!body || typeof body.audio !== 'string' || !body.audio) return fail(400, 'body needs audio (base64)');

  const bytes = Uint8Array.from(atob(body.audio), (c) => c.charCodeAt(0));
  const form = new FormData();
  form.append('model', MODEL);
  form.append('language', 'en');
  form.append('file', new Blob([bytes]), fileName(bytes));

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: { message?: string } };
  if (!res.ok) return fail(502, `transcribe failed: ${data.error?.message ?? `HTTP ${res.status}`}`);

  const text = (data.text ?? '').trim();
  return Response.json({ text, target: parseTarget(text) } satisfies AskResult);
}
