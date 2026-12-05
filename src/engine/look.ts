// One look (look.result@3): the prompt for a camera frame and the parsing of the model's answer. No network here.

import type { Box, LookResult, Nearness, Obstacle } from '../lib/types.ts';

/** Vision models are weak at exact positions (OpenAI's own docs), so we ask for coarse answers and a rough box. */
export function lookPrompt(target: string): string {
  return [
    `You are the eyes of a blind person who is walking toward: "${target}".`,
    'Look at this phone camera frame (held upright at chest height, pointing forward).',
    `Is "${target}" visible? Accept close matches (any door for "door", any bottle for "water bottle").`,
    'It may be across the room and look very small, or be partly hidden behind something. Check the whole frame carefully:',
    'tables, desks, shelves, counters, the floor and the background. A small far-away match still counts as found.',
    'Answer only with JSON:',
    '{"found": boolean,',
    ' "side": "left" | "center" | "right"  (which third of the frame its middle is in),',
    ' "box": {"x": 0-1, "y": 0-1, "w": 0-1, "h": 0-1}  (rough box, fractions of the frame, origin top-left),',
    ' "near": "far" | "mid" | "near" | "reach"  (reach = within arm\'s length; near = 1-2 steps; mid = 3-5 steps; far = more),',
    ' "size_m": typical real height of this kind of object in meters (door 2.0, chair 0.9, water bottle 0.25, keys 0.08),',
    ' "confidence": 0-1,',
    ' "label": short description of what you see, e.g. "blue water bottle on the table",',
    ' "obstacle": null or {"what": one or two words, "side": "left" | "center" | "right"}}',
    `obstacle: ONLY something directly ahead, within one step, that they would walk into or fall down: a chair, box or`,
    `person right in front, a closed door or wall right in front, or stairs, a curb or a drop right ahead. Name it plainly`,
    `("chair", "stairs down"). Never "${target}" itself, what it sits on, small things on the floor, or anything to the side`,
    `or more than one step away. Most frames have no obstacle: when in any doubt, null.`,
    'If it is not visible: same JSON with "found": false, "side": null, "box": null, "near": null, and "label": what is in view.',
  ].join('\n');
}

const NEARS: Nearness[] = ['far', 'mid', 'near', 'reach'];
/** A sighting the model itself doubts is treated as not seen, so a guess never steers someone across a room. */
export const MIN_CONFIDENCE = 0.45;

/** tan(half the vertical field of view) of an iPhone main camera held upright (~65 degrees top to bottom). */
export const TAN_HALF_VFOV = 0.637;

/** Distance in meters from how tall the object looks: real height / (2 * fraction of frame * tan(half FOV)).
 * null when unknown, or when the box touches the top or bottom edge (the object is cut off, so it's close). */
export function metersFrom(sizeM: number, box: Box): number | null {
  if (!(sizeM > 0) || box.h < 0.02 || box.y <= 0.01 || box.y + box.h >= 0.99) return null;
  return sizeM / (2 * box.h * TAN_HALF_VFOV);
}

export function nearnessFor(meters: number): Nearness {
  if (meters < 0.65) return 'reach'; // an arm's length
  if (meters < 1.6) return 'near';
  if (meters < 3.5) return 'mid';
  return 'far';
}
const SIDE_X: Record<string, number> = { left: 1 / 6, center: 1 / 2, right: 5 / 6 };

const clamp01 = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;

const OBSTACLE_SIDES = ['left', 'center', 'right'] as const;

function parseObstacle(o: unknown): Obstacle | null {
  if (!o || typeof o !== 'object') return null;
  const { what, side } = o as Record<string, unknown>;
  if (typeof what !== 'string' || !what.trim()) return null;
  const s = OBSTACLE_SIDES.find((x) => x === side) ?? 'center';
  return { what: what.trim().slice(0, 30), side: s };
}

/** Turns the model's text into a LookResult. Never throws: bad answers become "not found". */
export function parseLook(raw: string, model: string, ms: number): LookResult {
  let j: Record<string, unknown> = {};
  try {
    const text = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
    j = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { found: false, box: null, near: null, confidence: 0, label: 'unreadable answer', model, ms };
  }

  const label = typeof j.label === 'string' ? j.label.slice(0, 120) : '';
  const confidence = clamp01(j.confidence, 0.5);
  // Only what is straight ahead counts: side things made too many false warnings in testing.
  const parsed = parseObstacle(j.obstacle);
  let obstacle = parsed?.side === 'center' ? parsed : null;
  if (j.found !== true || confidence < MIN_CONFIDENCE) return { found: false, box: null, near: null, confidence, label, model, ms, obstacle };

  let near: Nearness = NEARS.includes(j.near as Nearness) ? (j.near as Nearness) : 'mid';
  const side = typeof j.side === 'string' ? SIDE_X[j.side] : undefined;
  const b = (j.box ?? {}) as Record<string, unknown>;
  let box: Box | null = null;
  if (typeof b.x === 'number' && typeof b.w === 'number') {
    const x = clamp01(b.x, 0);
    const y = clamp01(b.y, 0);
    box = { x, y, w: Math.min(clamp01(b.w, 0.2), 1 - x), h: Math.min(clamp01(b.h, 0.2), 1 - y) };
  }
  // The side (thirds) is more reliable than the box; when they disagree, move the box into the named third.
  if (side !== undefined) {
    const w = box?.w ?? 0.2;
    const center = box ? box.x + box.w / 2 : side;
    if (!box || Math.abs(center - side) > 1 / 3) {
      box = { x: Math.min(1 - w, Math.max(0, side - w / 2)), y: box?.y ?? 0.4, w, h: box?.h ?? 0.2 };
    }
    // "center" means go straight: center the box so the app says "ahead" instead of flipping left/right on a box
    // that is only a little off (the app's ahead zone is narrow, and boxes are rough).
    if (j.side === 'center' && box) box = { ...box, x: Math.min(1 - box.w, Math.max(0, 0.5 - box.w / 2)) };
  }
  if (!box) return { found: false, box: null, near: null, confidence, label, model, ms, obstacle };
  // Geometry beats the model's guess at distance when the whole object is in view.
  const m = typeof j.size_m === 'number' ? metersFrom(j.size_m, box) : null;
  if (m !== null) near = nearnessFor(m);
  // Close to the target, whatever is around it is where they're going: no warnings then.
  if (near === 'near' || near === 'reach') obstacle = null;
  return { found: true, box, near, confidence, label, model, ms, obstacle };
}
