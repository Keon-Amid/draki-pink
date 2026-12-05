// Scout's human voice: phrases spoken by the server's text to speech (/api/speak), saved on the phone and kept
// ready so the common cues play at once. A cue never waits for it: if a phrase isn't ready right now, the caller
// uses the phone's own voice and the phrase is fetched for next time.

import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? '';
/** Off without a server address or with EXPO_PUBLIC_HUMAN_VOICE=0. */
export const HUMAN_VOICE = BASE !== '' && process.env.EXPO_PUBLIC_HUMAN_VOICE !== '0';

/** Bump when the voice or its style changes on the server, so old saved phrases aren't reused. */
const VERSION = 'v1';
/** After this many phrases in a row fail to fetch, stop fetching for a while (no route, server down, no signal). */
const FAILS_TO_PAUSE = 3;
const PAUSE_MS = 45_000;
const FETCH_TIMEOUT_MS = 8000;
const MAX_CLIPS = 60;

type Clip = { player: AudioPlayer | null; ready: Promise<boolean> };
const clips = new Map<string, Clip>();
let current: AudioPlayer | null = null;
let fails = 0;
let pausedUntil = 0;
let turn = 0;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function nameFor(words: string): string {
  let h = 5381;
  for (let i = 0; i < words.length; i++) h = ((h * 33) ^ words.charCodeAt(i)) >>> 0;
  return `scout-voice-${VERSION}-${h.toString(16)}-${words.length}.mp3`;
}

/** The saved phrase if there is one, else fetch it from the server and save it. False when it can't be had. */
async function fetchClip(words: string, clip: Clip): Promise<boolean> {
  try {
    const file = new File(Paths.cache, nameFor(words));
    if (!file.exists) {
      if (Date.now() < pausedUntil) return false;
      // AbortSignal.timeout doesn't exist in React Native (it threw, so every phrase fell back to the phone voice).
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
      const res = await fetch(`${BASE}/api/speak?text=${encodeURIComponent(words)}`, { signal: abort.signal }).finally(() =>
        clearTimeout(timer),
      );
      if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('audio/')) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length < 200) throw new Error('empty audio');
      file.create({ overwrite: true });
      file.write(bytes);
    }
    clip.player = createAudioPlayer({ uri: file.uri });
    fails = 0;
    return true;
  } catch {
    if (++fails >= FAILS_TO_PAUSE) {
      pausedUntil = Date.now() + PAUSE_MS;
      fails = 0;
    }
    clips.delete(words); // try again another time
    return false;
  }
}

function clipFor(words: string): Clip {
  const have = clips.get(words);
  if (have) return have;
  const clip: Clip = { player: null, ready: Promise.resolve(false) };
  clips.set(words, clip);
  clip.ready = fetchClip(words, clip);
  if (clips.size > MAX_CLIPS) {
    const oldest = clips.keys().next().value as string;
    try {
      clips.get(oldest)?.player?.remove();
    } catch {
      // already gone
    }
    clips.delete(oldest);
  }
  return clip;
}

/** Get phrases ready ahead of time, so the first time they're needed they play at once. */
export function warm(phrases: string[]): void {
  if (!HUMAN_VOICE) return;
  for (const words of phrases) if (words.length <= 240) clipFor(words);
}

export function stopHuman(): void {
  turn++;
  try {
    current?.pause();
  } catch {
    // the player may already be gone
  }
  current = null;
}

/**
 * Says the words in the human voice. Resolves false when it can't right now: say them another way.
 * @param waitMs how long this line may wait for its audio. 0 (cues and warnings) never waits.
 */
export async function sayHuman(words: string, waitMs = 0): Promise<boolean> {
  stopHuman();
  const mine = turn;
  if (!HUMAN_VOICE || words.length > 240) return false;
  const clip = clipFor(words);
  const deadline = Date.now() + waitMs;
  if (waitMs > 0) await Promise.race([clip.ready, wait(waitMs)]);
  while (clip.player && !clip.player.isLoaded && Date.now() < deadline) await wait(30);
  if (mine !== turn) return true; // something newer is being said; stay quiet
  const p = clip.player;
  if (!p || !p.isLoaded) return false;
  try {
    await Promise.race([p.seekTo(0), wait(200)]);
    if (mine !== turn) return true;
    p.play();
    current = p;
    return true;
  } catch {
    return false;
  }
}
