// Fake look results so the app runs before keon's /api/look exists. NOT measurements: `ms` values are made up
// to feel realistic, and `model` is always 'mock' so the screen never passes them off as real.

import type { LookResult, Nearness } from './types.ts';

const miss = (ms: number): LookResult => ({ found: false, box: null, near: null, confidence: 0, label: '', model: 'mock', ms });

const seen = (cx: number, near: Nearness, ms: number): LookResult => ({
  found: true,
  box: { x: cx - 0.08, y: 0.45, w: 0.16, h: near === 'reach' ? 0.4 : near === 'near' ? 0.3 : near === 'mid' ? 0.2 : 0.12 },
  near,
  confidence: 0.85,
  label: 'mock object',
  model: 'mock',
  ms,
});

/** The scripted walk: searching, spotted far on the left, turning toward it, walking up, within reach. */
export const MOCK_SEQUENCE: LookResult[] = [
  miss(1100),
  miss(1250),
  miss(980),
  seen(0.15, 'far', 1320),
  seen(0.28, 'far', 1150),
  seen(0.4, 'far', 1040),
  seen(0.5, 'mid', 1210),
  seen(0.52, 'mid', 990),
  seen(0.49, 'near', 1080),
  seen(0.5, 'reach', 1130),
  seen(0.5, 'reach', 1060),
];

/** The mock result for loop step `step` (0-based); stays at the last one once the walk is over. */
export function mockLook(step: number): LookResult {
  return MOCK_SEQUENCE[Math.min(step, MOCK_SEQUENCE.length - 1)];
}

/** Waits like a real look would, then returns the scripted result. */
export async function mockLookAsync(step: number): Promise<LookResult> {
  const result = mockLook(step);
  await new Promise((resolve) => setTimeout(resolve, result.ms));
  return result;
}
