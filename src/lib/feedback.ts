// Vibration patterns and spoken cues. Patterns and timing live in feel.ts.

import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';

import { SPEECH_RATE, TAP_GAP_MS } from './feel.ts';
import type { Haptic } from './steer.ts';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function taps(count: number, style: Haptics.ImpactFeedbackStyle) {
  for (let i = 0; i < count; i++) {
    if (i > 0) await wait(TAP_GAP_MS);
    await Haptics.impactAsync(style);
  }
}

/** left: two quick light taps · right: three quick light taps · ahead: one medium tap · search: a selection tick ·
 * hold: one soft tap · arrived: the success notification. */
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
    }
  } catch {
    // No haptics on this device (web, simulator): guidance still speaks.
  }
}

/** Speaks words, cutting off whatever was still being said. */
export function speak(words: string): void {
  Speech.stop();
  Speech.speak(words, { rate: SPEECH_RATE, language: 'en-US' });
}

export function stopSpeaking(): void {
  Speech.stop();
}
