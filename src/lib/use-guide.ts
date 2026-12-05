// The guiding loop: take a frame every LOOK_EVERY_MS, send it while earlier looks are still out (up to LOOKS_IN_FLIGHT),
// and steer on each answer in order, dropping answers older than one already used.

import { useCallback, useEffect, useRef, useState } from 'react';

import { look, USE_MOCK_LOOK } from './api.ts';
import { playHaptic, speak, stopSpeaking } from './feedback.ts';
import { ARRIVE_HOLD_MS, CAPTURE_FAILS_TO_SPEAK, HISTORY_SIZE, LOOK_EVERY_MS, LOOKS_IN_FLIGHT } from './feel.ts';
import { mockLookAsync } from './mock-look.ts';
import { steer, type Cue } from './steer.ts';
import { shouldSay, type Spoken } from './talk.ts';
import type { LookDetail, LookResult } from './types.ts';

export type GuidePhase = 'idle' | 'guiding' | 'arrived' | 'error';

export type GuideState = {
  phase: GuidePhase;
  target: string;
  last: LookResult | null;
  cue: Cue | null;
  /** Client-measured seconds for the last look (frame + upload + model + reply); null before the first. */
  secondsPerLook: number | null;
  /** True while looks are fake (no /api/look yet). */
  mock: boolean;
  error: string | null;
};

/** Takes a camera frame as base64 JPEG, or null if the camera isn't ready. */
export type CaptureFrame = () => Promise<string | null>;

/** After the opening line starts, only arrival may interrupt it for this long (plus talk.ts MIN_GAP_MS). */
const INTRO_QUIET_MS = 2500;
const TROUBLE = 'Having trouble seeing, hold still';
/** The opening line may wait this long for Scout's human voice (it starts that much later at worst). */
const INTRO_VOICE_WAIT_MS = 700;
/** What Scout says when guiding starts. Exported so the voice can be fetched as soon as the target is known. */
export const openingLine = (target: string) => `Looking for ${target}. Phone up at chest height, turn slowly. Tap to hear where it is.`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Optional: improve a look result on the phone before steering (e.g. LiDAR distance replaces the guessed nearness). */
export type RefineLook = (result: LookResult, image: string) => Promise<LookResult>;

/** Optional: how closely the next look should be ("high" while searching or far, "low" up close). */
export type PickDetail = () => LookDetail | undefined;
/** Optional: a stand-in look from the motion lock (lock.ts): where the target is relative to the phone right now.
 * Null when there is no lock. While it answers, it steers, and the 2-second-old model answers only correct it. */
export type TrackLook = () => LookResult | null;
/** How often the lock steers. */
const TRACK_EVERY_MS = 200;
/** Vibration from the lock repeats no faster than this (it ticks five times a second; patterns take up to 0.4 s). */
const TRACK_HAPTIC_MS = 700;

export function useGuide(capture: CaptureFrame, refine?: RefineLook, pickDetail?: PickDetail, track?: TrackLook) {
  const [state, setState] = useState<GuideState>({
    phase: 'idle',
    target: '',
    last: null,
    cue: null,
    secondsPerLook: null,
    mock: USE_MOCK_LOOK,
    error: null,
  });
  const run = useRef(0); // bumping it cancels the running loop
  const captureRef = useRef(capture);
  const refineRef = useRef(refine);
  const detailRef = useRef(pickDetail);
  const trackRef = useRef(track);
  useEffect(() => {
    captureRef.current = capture;
    refineRef.current = refine;
    detailRef.current = pickDetail;
    trackRef.current = track;
  }, [capture, refine, pickDetail, track]);

  const stop = useCallback(() => {
    run.current++;
    stopSpeaking();
    setState((s) => ({ ...s, phase: s.phase === 'arrived' ? 'arrived' : 'idle' }));
  }, []);

  const start = useCallback(async (target: string) => {
    const id = ++run.current;
    const history: LookResult[] = [];
    let prev: Cue | null = null;
    // The opening instruction takes a few seconds to say; count it as recent speech so the first cues don't cut it off.
    let lastSpoken: Spoken | null = { state: 'search', direction: null, near: null, at: Date.now() + INTRO_QUIET_MS };
    let sent = 0; // frames sent so far (also the mock step)
    let used = -1; // newest frame whose answer has been used
    let inFlight = 0;
    let troubleSpoken = false;
    let captureFails = 0;
    let reachedAt: number | null = null; // when "reach out now" was first given, while it still holds
    setState({ phase: 'guiding', target, last: null, cue: null, secondsPerLook: null, mock: USE_MOCK_LOOK, error: null });
    speak(openingLine(target), INTRO_VOICE_WAIT_MS);

    let lastHaptic: string | null = null;
    let lastHapticAt = 0;
    /** One look (a model answer, or a stand-in from the motion lock) in, one cue out: screen, vibration, speech. */
    const steerWith = (result: LookResult, seconds: number | null, tracked: boolean) => {
      if (run.current !== id) return;
      history.push(result);
      if (history.length > HISTORY_SIZE) history.shift();
      const cue = steer(history, prev);
      const say = shouldSay(cue, prev, lastSpoken, Date.now());
      prev = cue;
      // "Reach out now" keeps guiding (camera on) for ARRIVE_HOLD_MS; only then is it found and the loop stops.
      if (cue.state === 'arrived') reachedAt ??= Date.now();
      else reachedAt = null;
      const arrived = reachedAt !== null && Date.now() - reachedAt >= ARRIVE_HOLD_MS;
      setState((s) => ({ ...s, phase: arrived ? 'arrived' : 'guiding', last: result, cue, secondsPerLook: seconds ?? s.secondsPerLook, error: null }));
      const now = Date.now();
      if (!tracked || cue.haptic !== lastHaptic || now - lastHapticAt >= TRACK_HAPTIC_MS) {
        void playHaptic(cue.haptic);
        lastHaptic = cue.haptic;
        lastHapticAt = now;
      }
      if (say) {
        speak(cue.words);
        lastSpoken = { state: cue.state, direction: cue.direction, near: cue.near, at: Date.now(), obstacle: !!cue.obstacle };
      }
      if (arrived) run.current++;
    };
    const apply = (n: number, result: LookResult, began: number) => {
      if (run.current !== id || n <= used) return; // stopped, or a newer frame already answered
      used = n;
      troubleSpoken = false;
      const seconds = (Date.now() - began) / 1000;
      // With a motion lock, this answer (about where the phone pointed ~2 s ago) has already corrected the lock in
      // refine(); what steers is where the target is relative to the phone right now.
      const live = trackRef.current?.() ?? null;
      steerWith(live ?? result, seconds, live !== null);
    };
    // The lock steers on its own between model answers, so guidance follows the phone's turning at once.
    void (async () => {
      while (run.current === id) {
        const live = trackRef.current?.() ?? null;
        if (live) steerWith(live, null, true);
        await wait(TRACK_EVERY_MS);
      }
    })();
    const fail = (e: unknown) => {
      if (run.current !== id) return;
      setState((s) => ({ ...s, error: e instanceof Error ? e.message : String(e) }));
      if (!troubleSpoken) speak(TROUBLE);
      troubleSpoken = true;
    };

    while (run.current === id) {
      const began = Date.now();
      if (inFlight < LOOKS_IN_FLIGHT) {
        const n = sent++;
        try {
          if (USE_MOCK_LOOK) {
            inFlight++;
            mockLookAsync(n).then((r) => apply(n, r, began), fail).finally(() => inFlight--);
          } else {
            // One frame at a time; the camera can't take two at once. The camera is often not ready for the first
            // second (and restarts when the photo size is set), so a few failed photos are retried quietly.
            const image = await captureRef.current().catch(() => null);
            if (!image) {
              if (++captureFails < CAPTURE_FAILS_TO_SPEAK) {
                await wait(300);
                continue;
              }
              throw new Error('camera not ready');
            }
            captureFails = 0;
            inFlight++;
            look({ image, target, detail: detailRef.current?.() })
              .then((r) => (refineRef.current ? refineRef.current(r, image) : r))
              .then((r) => apply(n, r, began), fail)
              .finally(() => inFlight--);
          }
        } catch (e) {
          fail(e);
        }
      }
      await wait(Math.max(50, LOOK_EVERY_MS - (Date.now() - began)));
    }
  }, []);

  useEffect(() => () => {
    run.current++;
    stopSpeaking();
  }, []);

  return { state, start, stop };
}
