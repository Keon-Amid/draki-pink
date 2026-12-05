// When to speak. Steering (steer.ts) decides the cue for every look; this decides whether the cue is worth saying
// out loud. Vibration already plays on every look, so speech is for changes only: a new direction (seen twice in a
// row), getting closer, arriving, or a short reminder when nothing has been said for a while.

import type { Cue } from './steer.ts';
import type { Nearness } from './types.ts';

export type Spoken = Pick<Cue, 'state' | 'direction' | 'near'> & { at: number; obstacle?: boolean };

/** Never two utterances closer than this (arrival excepted). */
export const MIN_GAP_MS = 1800;
/** While nothing changes, repeat the cue after this long, so the person knows Scout is still working. */
export const REPEAT_MS = 6000;
/** Getting closer is said only if the last speech is at least this old. */
export const CLOSER_GAP_MS = 3000;

const RANK: Record<Nearness, number> = { far: 0, mid: 1, near: 2, reach: 3 };

/**
 * @param cue the cue for the newest look
 * @param prevCue the cue for the look before it (a new direction must show up twice in a row before it's spoken)
 * @param last what was last spoken, or null
 * @param now milliseconds
 */
export function shouldSay(cue: Cue, prevCue: Cue | null, last: Spoken | null, now: number): boolean {
  if (cue.state === 'arrived') return last?.state !== 'arrived';
  // Something in the way: said at once (cutting off other speech), then repeated while it stays.
  if (cue.obstacle) return !last?.obstacle || (last.at <= now && now - last.at >= REPEAT_MS);
  if (cue.state === 'hold') return false; // a single missed frame: vibration only
  const gap = last ? now - last.at : Infinity;
  if (gap < MIN_GAP_MS) return false;
  if (last?.obstacle) return true; // the way is clear again: say where to go

  if (cue.state === 'search') return last?.state !== 'search' || gap >= REPEAT_MS;

  // guide
  if (!last || last.state !== 'guide') return true; // first sighting
  if (cue.direction !== last.direction) {
    const stable = prevCue?.state === 'guide' && prevCue.direction === cue.direction;
    return stable;
  }
  if (cue.near && last.near && RANK[cue.near] > RANK[last.near] && gap >= CLOSER_GAP_MS) return true;
  return gap >= REPEAT_MS;
}
