// Scout's memory, which lives on a Boat computer (boat/memory_server.py) and keeps running when the app is closed.
// The phone tells it what it saw; later it answers "where did I last see my keys?".
// The app reaches it through our own server (/api/memory, memory.where@2), so the Boat address never ships in the
// app and memory can be switched on without a new build. While the server has no Boat address, every call is a no-op.

import type { Nearness } from './types.ts';

const API = process.env.EXPO_PUBLIC_API_URL ?? '';
/** For local testing only: talk to a memory server directly (scripts/boat-deploy.sh prints its address). */
const DIRECT = process.env.EXPO_PUBLIC_MEMORY_URL ?? '';
/** One shared memory for the demo; per-person memories need accounts, which are out of scope. */
const DEVICE = process.env.EXPO_PUBLIC_MEMORY_DEVICE ?? 'demo';

/** Whether there is anywhere to ask at all. */
const REACHABLE = DIRECT !== '' || API !== '';

/** True once the server has said its memory is on (it has a Boat address). */
let on = DIRECT !== '';
export const memoryIsOn = (): boolean => on;

export type Sighting = {
  found: boolean;
  /** False when the server has no memory behind it. */
  on?: boolean;
  target?: string;
  /** What the camera saw, e.g. "silver keys on the wooden table". */
  label?: string;
  near?: Nearness | null;
  meters?: number | null;
  ageSeconds?: number;
};

/** Boat's private URLs carry a ?_token=...; keep it while adding our own path and query. */
export function memoryUrl(path: string, params: Record<string, string> = {}, raw: string = DIRECT): string {
  const [base, query = ''] = raw.split('?');
  const extra = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const all = [query, ...extra].filter(Boolean).join('&');
  return `${base.replace(/\/+$/, '')}${path}${all ? `?${all}` : ''}`;
}

/** Fire and forget: never slows a look down, never throws. */
export function remember(target: string, label: string, near: Nearness | null, meters: number | null): void {
  if (!REACHABLE) return;
  void fetch(DIRECT ? memoryUrl('/seen') : `${API}/api/memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device: DEVICE, target, label, near, meters }),
  })
    .then((res) => res.json())
    .then((data: { on?: boolean }) => {
      if (!DIRECT) on = data.on === true;
    })
    .catch(() => undefined);
}

/** Where the thing was last seen, or null when memory is off, slow (2.5 s) or has nothing. */
export async function recall(target: string): Promise<Sighting | null> {
  if (!REACHABLE) return null;
  try {
    const url = DIRECT
      ? memoryUrl('/where', { device: DEVICE, q: target })
      : `${API}/api/memory?device=${encodeURIComponent(DEVICE)}&q=${encodeURIComponent(target)}`;
    // AbortSignal.timeout doesn't exist in React Native: it throws, which made every recall come back empty.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 2500);
    let s: Sighting;
    try {
      const res = await fetch(url, { signal: abort.signal });
      s = (await res.json()) as Sighting;
    } finally {
      clearTimeout(timer);
    }
    if (!DIRECT) on = s.on === true;
    return s.found ? s : null;
  } catch {
    return null;
  }
}

/** "just now", "4 minutes ago", "2 hours ago", "yesterday". */
export function ago(seconds: number): string {
  if (seconds < 60) return 'just now';
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} ${m === 1 ? 'minute' : 'minutes'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
