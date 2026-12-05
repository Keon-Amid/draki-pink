// Scout's memory, which lives on a Boat computer (boat/memory_server.py) and keeps running when the app is closed.
// The phone tells it what it saw; later it answers "where did I last see my keys?". Off (every call is a no-op)
// until EXPO_PUBLIC_MEMORY_URL is set by scripts/boat-deploy.sh.

import type { Nearness } from './types.ts';

const URL_RAW = process.env.EXPO_PUBLIC_MEMORY_URL ?? '';
/** One shared memory for the demo; per-person memories need accounts, which are out of scope. */
const DEVICE = process.env.EXPO_PUBLIC_MEMORY_DEVICE ?? 'demo';

export const MEMORY_ON = URL_RAW !== '';

export type Sighting = {
  found: boolean;
  target?: string;
  /** What the camera saw, e.g. "silver keys on the wooden table". */
  label?: string;
  near?: Nearness | null;
  meters?: number | null;
  ageSeconds?: number;
};

/** Boat's private URLs carry a ?_token=...; keep it while adding our own path and query. */
export function memoryUrl(path: string, params: Record<string, string> = {}, raw: string = URL_RAW): string {
  const [base, query = ''] = raw.split('?');
  const extra = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const all = [query, ...extra].filter(Boolean).join('&');
  return `${base.replace(/\/+$/, '')}${path}${all ? `?${all}` : ''}`;
}

/** Fire and forget: never slows a look down, never throws. */
export function remember(target: string, label: string, near: Nearness | null, meters: number | null): void {
  if (!MEMORY_ON) return;
  void fetch(memoryUrl('/seen'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device: DEVICE, target, label, near, meters }),
  }).catch(() => undefined);
}

/** Where the thing was last seen, or null when memory is off, slow (2 s) or has nothing. */
export async function recall(target: string): Promise<Sighting | null> {
  if (!MEMORY_ON) return null;
  try {
    const res = await fetch(memoryUrl('/where', { device: DEVICE, q: target }), { signal: AbortSignal.timeout(2000) });
    const s = (await res.json()) as Sighting;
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
