// The guiding loop: about once a second, take a frame, look for the target, steer, vibrate, speak.

import { useCallback, useEffect, useRef, useState } from 'react';

import { look, USE_MOCK_LOOK } from './api.ts';
import { playHaptic, speak, stopSpeaking } from './feedback.ts';
import { HISTORY_SIZE, LOOK_EVERY_MS } from './feel.ts';
import { mockLookAsync } from './mock-look.ts';
import { steer, type Cue } from './steer.ts';
import type { LookResult } from './types.ts';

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

const TROUBLE = 'Having trouble seeing, hold still';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Optional: improve a look result on the phone before steering (e.g. LiDAR distance replaces the guessed nearness). */
export type RefineLook = (result: LookResult) => Promise<LookResult>;

export function useGuide(capture: CaptureFrame, refine?: RefineLook) {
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
  useEffect(() => {
    captureRef.current = capture;
    refineRef.current = refine;
  }, [capture, refine]);

  const stop = useCallback(() => {
    run.current++;
    stopSpeaking();
    setState((s) => ({ ...s, phase: s.phase === 'arrived' ? 'arrived' : 'idle' }));
  }, []);

  const start = useCallback(async (target: string) => {
    const id = ++run.current;
    const history: LookResult[] = [];
    let prev: Cue | null = null;
    let step = 0;
    let troubleSpoken = false;
    setState({ phase: 'guiding', target, last: null, cue: null, secondsPerLook: null, mock: USE_MOCK_LOOK, error: null });
    speak(`Looking for ${target}. Move slowly.`);

    while (run.current === id) {
      const began = Date.now();
      try {
        let result: LookResult;
        if (USE_MOCK_LOOK) {
          result = await mockLookAsync(step);
        } else {
          const image = await captureRef.current();
          if (!image) throw new Error('camera not ready');
          result = await look({ image, target });
          if (refineRef.current) result = await refineRef.current(result);
        }
        if (run.current !== id) return;
        step++;
        troubleSpoken = false;
        history.push(result);
        if (history.length > HISTORY_SIZE) history.shift();
        const cue = steer(history, prev);
        prev = cue;
        const seconds = (Date.now() - began) / 1000;
        const arrived = cue.state === 'arrived';
        setState((s) => ({ ...s, phase: arrived ? 'arrived' : 'guiding', last: result, cue, secondsPerLook: seconds, error: null }));
        void playHaptic(cue.haptic);
        if (cue.say) speak(cue.say);
        if (arrived) {
          run.current++;
          return;
        }
      } catch (e) {
        if (run.current !== id) return;
        const message = e instanceof Error ? e.message : String(e);
        setState((s) => ({ ...s, error: message }));
        if (!troubleSpoken) speak(TROUBLE);
        troubleSpoken = true;
      }
      await wait(Math.max(0, LOOK_EVERY_MS - (Date.now() - began)));
    }
  }, []);

  useEffect(() => () => {
    run.current++;
    stopSpeaking();
  }, []);

  return { state, start, stop };
}
