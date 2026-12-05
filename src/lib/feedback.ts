// Vibration patterns and spoken cues. Patterns and timing live in feel.ts.

import { setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';

import { SPEECH_RATE, TAP_GAP_MS } from './feel.ts';
import type { Haptic } from './steer.ts';
import { sayHuman, stopHuman } from './human-voice.ts';
import { pickVoice } from './voice-pick.ts';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function taps(count: number, style: Haptics.ImpactFeedbackStyle) {
  for (let i = 0; i < count; i++) {
    if (i > 0) await wait(TAP_GAP_MS);
    await Haptics.impactAsync(style);
  }
}

/** left: two quick light taps · right: three quick light taps · ahead: one medium tap · search: a selection tick ·
 * hold: one soft tap · arrived: the success notification · careful: the warning notification (something in the way). */
export async function playHaptic(haptic: Haptic): Promise<void> {
  try {
    switch (haptic) {
      case 'left':
        return await taps(2, Haptics.ImpactFeedbackStyle.Light);
      case 'right':
        return await taps(3, Haptics.ImpactFeedbackStyle.Light);
      case 'ahead':
        return await taps(1, Haptics.ImpactFeedbackStyle.Medium);
      case 'search':
        return await Haptics.selectionAsync();
      case 'hold':
        return await taps(1, Haptics.ImpactFeedbackStyle.Soft);
      case 'arrived':
        return await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'careful':
        return await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  } catch {
    // No haptics on this device (web, simulator): guidance still speaks.
  }
}

/** Playback mode: speech is heard even with the ring/silent switch on, and through the loudspeaker (not the earpiece,
 * which iOS uses while the mic is open). Recording switches the session; call this again after recording. */
let playbackReady: Promise<void> | null = null;
export function setPlaybackAudio(): Promise<void> {
  playbackReady = setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, shouldRouteThroughEarpiece: false })
    .catch(() => undefined);
  return playbackReady;
}

/** The best installed voice (voice-pick.ts), looked up once; undefined means the system default. Never rejects. */
let voiceLookup: Promise<string | undefined> | null = null;
function bestVoice(): Promise<string | undefined> {
  voiceLookup ??= Speech.getAvailableVoicesAsync()
    .then((voices) => pickVoice(voices))
    .catch(() => undefined);
  // Never hold up speech for long: if the lookup is slow, this utterance uses the default voice.
  return Promise.race([voiceLookup, wait(300).then(() => undefined)]);
}

let speakTurn = 0;
/**
 * Speaks words, cutting off whatever was still being said. Scout's human voice (human-voice.ts) when the phrase is
 * ready; otherwise the phone's own best voice, so guidance is never late or silent.
 * @param waitForVoiceMs how long this line may wait for the human voice. Leave at 0 for cues and warnings (they must
 *   never be late); a greeting or an opening line can afford a moment.
 */
export function speak(words: string, waitForVoiceMs = 0): void {
  const mine = ++speakTurn;
  Speech.stop();
  void (playbackReady ?? setPlaybackAudio())
    .then(() => sayHuman(words, waitForVoiceMs))
    .then(async (said) => {
      if (said || mine !== speakTurn) return;
      const voice = await bestVoice();
      if (mine !== speakTurn) return;
      Speech.speak(words, { rate: SPEECH_RATE, language: 'en-US', ...(voice ? { voice } : {}) });
    });
}

export function stopSpeaking(): void {
  speakTurn++;
  stopHuman();
  Speech.stop();
}
