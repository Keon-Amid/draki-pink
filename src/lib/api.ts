// Client for keon's HTTP API (CONTRACT.md: look.result@1, ask.target@1, read.label@1, api.errors@1).

import type { ApiError, AskRequest, AskResult, LookRequest, LookResult, ReadRequest, ReadResult } from './types.ts';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? '';

async function post<Req, Res>(path: string, body: Req): Promise<Res> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({ error: `HTTP ${res.status}` }))) as Res | ApiError;
  if (!res.ok || (typeof data === 'object' && data !== null && 'error' in data)) {
    throw new Error((data as ApiError).error ?? `HTTP ${res.status}`);
  }
  return data as Res;
}

export const look = (req: LookRequest) => post<LookRequest, LookResult>('/api/look', req);
export const ask = (req: AskRequest) => post<AskRequest, AskResult>('/api/transcribe', req);
export const read = (req: ReadRequest) => post<ReadRequest, ReadResult>('/api/read', req);

/** Fake looks unless EXPO_PUBLIC_MOCK_LOOK is '0' (keon's /api/look isn't live yet). */
export const USE_MOCK_LOOK = process.env.EXPO_PUBLIC_MOCK_LOOK !== '0';
