// The steering brain: recent look results in, one cue out. Pure and deterministic, so it's unit tested
// (src/lib/steer.test.ts). Rules keep guidance "slow and sure": a single missed or odd frame never flips the cue.

import type { LookResult, Nearness, Obstacle } from './types.ts';

export type Direction = 'left' | 'slight_left' | 'ahead' | 'slight_right' | 'right';

/** search: nothing seen yet · hold: lost it for a moment · guide: steering · arrived: within reach. */
export type CueState = 'search' | 'hold' | 'guide' | 'arrived';

/** Which vibration pattern to play (src/lib/feedback.ts). */
export type Haptic = 'search' | 'hold' | 'left' | 'right' | 'ahead' | 'arrived' | 'careful';

export type Cue = {
  state: CueState;
  direction: Direction | null;
  near: Nearness | null;
  /** Spoken only when it differs from the previous cue's words; null means stay quiet. */
  say: string | null;
  haptic: Haptic;
  /** Set when something is in the way: the words become a warning and the haptic 'careful'. */
  obstacle: Obstacle | null;
  /** The words for this situation, spoken or not; used to tell whether anything changed. */
  words: string;
};

/** Edges of the direction zones, as the object's center across the frame (0 = left edge, 1 = right edge). */
export const ZONES = { left: 0.3, slightLeft: 0.43, slightRight: 0.57, right: 0.7 } as const;
/** How far past a zone edge the center must move before the direction changes. */
export const HYSTERESIS = 0.04;
/** Misses in a row before "hold still" becomes "search". */
export const MISSES_TO_SEARCH = 2;
/** "reach" readings in a row (while roughly ahead) before we say "reach out". 3, because looks overlap and two can
 * land within half a second. */
export const REACH_TO_ARRIVE = 3;
/** Looks in a row that must report something in the way before we warn, so one odd frame never cries wolf. */
export const OBSTACLE_TO_WARN = 2;

/** The obstacle to warn about: the newest one, if the last OBSTACLE_TO_WARN looks all report one. */
export function obstacleIn(history: LookResult[]): Obstacle | null {
  const last = history.slice(-OBSTACLE_TO_WARN);
  if (last.length < OBSTACLE_TO_WARN || !last.every((l) => l.obstacle)) return null;
  return last[last.length - 1].obstacle ?? null;
}

function warning(o: Obstacle): string {
  if (o.side === 'center') return `Careful, ${o.what} right in front of you. Go slowly`;
  return `Careful, ${o.what} on your ${o.side}`;
}

const ORDER: Direction[] = ['left', 'slight_left', 'ahead', 'slight_right', 'right'];

function zoneOf(cx: number): Direction {
  if (cx < ZONES.left) return 'left';
  if (cx < ZONES.slightLeft) return 'slight_left';
  if (cx <= ZONES.slightRight) return 'ahead';
  if (cx <= ZONES.right) return 'slight_right';
  return 'right';
}

/** The direction for center cx, keeping the previous direction unless cx is clearly past the zone edge. */
export function directionFor(cx: number, prev: Direction | null): Direction {
  const raw = zoneOf(cx);
  if (!prev || raw === prev) return raw;
  // Only accept the new zone if cx is still in it after nudging back toward prev by the hysteresis margin.
  const towardPrev = ORDER.indexOf(prev) < ORDER.indexOf(raw) ? -HYSTERESIS : HYSTERESIS;
  return zoneOf(cx + towardPrev) === raw ? raw : prev;
}

const TURN_WORDS: Record<Direction, string> = {
  left: "It's on your left. Turn left",
  slight_left: 'A little to your left',
  ahead: 'Straight ahead',
  slight_right: 'A little to your right',
  right: "It's on your right. Turn right",
};

const NEAR_WORDS: Record<Nearness, string> = {
  far: 'keep walking',
  mid: 'just a few more steps',
  near: "you're close, slow down",
  reach: "you're almost there",
};

function hapticFor(d: Direction): Haptic {
  if (d === 'left' || d === 'slight_left') return 'left';
  if (d === 'right' || d === 'slight_right') return 'right';
  return 'ahead';
}

function center(look: LookResult): number | null {
  return look.found && look.box ? look.box.x + look.box.w / 2 : null;
}

/**
 * @param history recent look results, oldest first (the last few are enough)
 * @param prev the cue we gave last time, or null at the start
 */
export function steer(history: LookResult[], prev: Cue | null): Cue {
  const obstacle = obstacleIn(history);
  const finish = (base: Omit<Cue, 'say' | 'obstacle'>): Cue => {
    // Something in the way outranks steering, except once they can reach the target.
    const c: Omit<Cue, 'say'> =
      obstacle && base.state !== 'arrived'
        ? { ...base, obstacle, haptic: 'careful', words: warning(obstacle) }
        : { ...base, obstacle: null };
    return { ...c, say: prev && prev.words === c.words ? null : c.words };
  };

  let misses = 0;
  for (let i = history.length - 1; i >= 0 && !history[i].found; i--) misses++;
  const everFound = history.some((l) => l.found);

  if (history.length === 0 || !everFound || misses >= MISSES_TO_SEARCH) {
    return finish({ state: 'search', direction: null, near: null, haptic: 'search', words: "I don't see it yet. Turn slowly" });
  }
  if (misses > 0) {
    return finish({ state: 'hold', direction: prev?.direction ?? null, near: prev?.near ?? null, haptic: 'hold', words: 'Hold on, let me look' });
  }

  // The newest look found it. Smooth the position over the found looks among the last two.
  const recent = history.slice(-2).map(center).filter((c): c is number => c !== null);
  const cx = recent.reduce((a, b) => a + b, 0) / recent.length;
  const direction = directionFor(cx, prev?.direction ?? null);
  const near = history[history.length - 1].near ?? 'far';

  let reachRun = 0;
  for (let i = history.length - 1; i >= 0 && history[i].found && history[i].near === 'reach'; i--) reachRun++;
  const roughlyAhead = direction === 'ahead' || direction === 'slight_left' || direction === 'slight_right';

  if (reachRun >= REACH_TO_ARRIVE && roughlyAhead) {
    const side = direction === 'ahead' ? '' : direction === 'slight_left' ? ', slightly left' : ', slightly right';
    return finish({ state: 'arrived', direction, near: 'reach', haptic: 'arrived', words: `You're there. Reach out now${side}` });
  }

  const words = direction === 'ahead' ? `Straight ahead, ${NEAR_WORDS[near]}` : TURN_WORDS[direction];
  return finish({ state: 'guide', direction, near, haptic: hapticFor(direction), words });
}

/** Every fixed phrase steering can say (warnings and arrivals with a side excepted), so the voice can get them ready. */
export const FIXED_PHRASES: string[] = [
  "I don't see it yet. Turn slowly",
  'Hold on, let me look',
  "You're there. Reach out now",
  ...(['left', 'slight_left', 'slight_right', 'right'] as Direction[]).map((d) => TURN_WORDS[d]),
  ...(['far', 'mid', 'near', 'reach'] as Nearness[]).map((n) => `Straight ahead, ${NEAR_WORDS[n]}`),
];
