// /api/memory (memory.where@2): Scout's memory, which lives on a Boat computer (boat/memory_server.py).
// The app talks to this route and this route talks to Boat, so the Boat address stays on the server: turning memory
// on is setting BOAT_MEMORY_URL and redeploying, with no new app build. Unset: every call answers "off".
// Memory trouble never breaks guidance: errors come back as { on, found: false }.

import { memoryUrl } from '@/lib/memory';

const BOAT = process.env.BOAT_MEMORY_URL ?? '';
const TIMEOUT_MS = 3000;

/** GET /api/memory?q=keys&device=demo -> the newest sighting of that thing, or { found: false }. */
export async function GET(req: Request): Promise<Response> {
  if (!BOAT) return Response.json({ on: false, found: false });
  const q = new URL(req.url).searchParams;
  try {
    const res = await fetch(memoryUrl('/where', { device: q.get('device') ?? 'demo', q: q.get('q') ?? '' }, BOAT), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return Response.json({ ...data, on: true });
  } catch (e) {
    return Response.json({ on: true, found: false, error: e instanceof Error ? e.message : String(e) });
  }
}

/** POST /api/memory { device, target, label, near, meters } -> saved on Boat. */
export async function POST(req: Request): Promise<Response> {
  if (!BOAT) return Response.json({ on: false, ok: false });
  const body = await req.text();
  try {
    const res = await fetch(memoryUrl('/seen', {}, BOAT), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json()) as Record<string, unknown>;
    return Response.json({ ...data, on: true }, { status: res.ok ? 200 : 502 });
  } catch (e) {
    return Response.json({ on: true, ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
