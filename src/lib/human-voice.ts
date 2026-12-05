// Scout's human voice: phrases spoken by the server's text-to-speech (/api/speak), kept ready on the phone so the
// common cues play instantly. When a phrase isn't ready in time, the caller falls back to the phone's own voice.

import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? '';
/** Off without a server address (the audio player needs a full URL) or with EXPO_PUBLIC_HUMAN_VOICE=0. */
export const HUMAN_VOICE = BASE !== '' && process.env.EXPO_PUBLIC_HUMAN_VOICE !== '0';

/** How long a phrase may take to get ready before the phone's own voice says it. */
const READY_MS = 900;
/** After this many phrases in a row fail to load, stop trying for a while (server down, no signal). */
const FAILS_TO_PAUSE = 2;
const PAUSE_MS = 45_000;

const players = new Map<string, AudioPlayer>();
let current: AudioPlayer | null = null;
let fails = 0;
let pausedUntil = 0;
let turn = 0;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Is the server's voice there? Checked once (and again after a failure), so a server without /api/speak never
 * delays a single cue: until this says yes, the phone's own voice is used at once. */
let serverHasVoice = false;
let checkedAt = 0;
async function checkServer(): Promise<void> {
  if (serverHasVoice || Date.now() - checkedAt < 60_000) return;
  checkedAt = Date.now();
  try {
    const res = await fetch(`${BASE}/api/speak?text=${encodeURIComponent('Okay')}`, { signal: AbortSignal.timeout(6000) });
    serverHasVoice = res.ok && (res.headers.get('content-type') ?? '').startsWith('audio/');
  } catch {
    serverHasVoice = false;
  }
}

function playerFor(words: string): AudioPlayer | null {
  let p = players.get(words);
  if (!p) {
    try {
      p = createAudioPlayer({ uri: `${BASE}/api/speak?text=${encodeURIComponent(words)}` });
    } catch {
      return null;
    }
    if (players.size > 120) {
      const [oldest, old] = players.entries().next().value as [string, AudioPlayer];
      old.remove();
      players.delete(oldest);
    }
    players.set(words, p);
  }
  return p;
}

/** Get phrases ready ahead of time (the fixed cues), so the first time they're needed they play at once. */
export function warm(phrases: string[]): void {
  if (!HUMAN_VOICE) return;
  void checkServer().then(() => {
    if (serverHasVoice) for (const words of phrases) playerFor(words);
  });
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

/** Says the words in the human voice. Resolves false when it couldn't in time: say them another way. */
export async function sayHuman(words: string): Promise<boolean> {
  stopHuman();
  if (!HUMAN_VOICE || Date.now() < pausedUntil) return false;
  if (!serverHasVoice) {
    void checkServer();
    return false;
  }
  const mine = turn;
  const p = playerFor(words);
  if (!p) return false;
  const began = Date.now();
  while (!p.isLoaded && Date.now() - began < READY_MS) await wait(40);
  if (mine !== turn) return true; // something newer is being said; stay quiet
  if (!p.isLoaded) {
    if (++fails >= FAILS_TO_PAUSE) pausedUntil = Date.now() + PAUSE_MS;
    return false;
  }
  fails = 0;
  try {
    await p.seekTo(0);
    if (mine !== turn) return true;
    p.play();
    current = p;
    return true;
  } catch {
    return false;
  }
}
