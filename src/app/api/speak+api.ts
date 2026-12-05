// GET /api/speak?text=...: Scout's human voice. Text in, speech (MP3) out, from OpenAI text to speech.
// GET so the phone's audio player can load it by URL and the host can cache each phrase.

const MODEL = process.env.SPEAK_MODEL ?? 'gpt-4o-mini-tts';
const VOICE = process.env.SPEAK_VOICE ?? 'coral';
/** How Scout should sound: a calm person walking beside you, not a machine reading out commands. */
const STYLE =
  'You are a warm, calm human guide walking beside a blind person. Speak naturally and kindly, at a steady, ' +
  'unhurried pace, like a trusted friend. Clear and reassuring, never robotic. Warnings sound alert but not alarmed.';
const MAX_CHARS = 240;

/** Phrases repeat constantly ("A little to your left"), so each is made once and kept. */
const made = new Map<string, ArrayBuffer>();

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function GET(req: Request): Promise<Response> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return fail(500, 'server has no OPENAI_API_KEY');
  const text = (new URL(req.url).searchParams.get('text') ?? '').trim();
  if (!text) return fail(400, 'needs ?text=');
  if (text.length > MAX_CHARS) return fail(400, `text is over ${MAX_CHARS} characters`);

  let audio = made.get(text);
  if (!audio) {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ model: MODEL, voice: VOICE, input: text, instructions: STYLE, response_format: 'mp3' }),
    }).catch((e: unknown) => e as Error);
    if (res instanceof Error) return fail(502, `speak failed: ${res.message}`);
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      return fail(502, `speak failed: ${data.error?.message ?? `HTTP ${res.status}`}`);
    }
    audio = await res.arrayBuffer();
    if (made.size < 300) made.set(text, audio);
  }
  return new Response(audio, {
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=86400', 'Content-Length': String(audio.byteLength) },
  });
}
