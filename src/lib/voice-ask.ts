// "Hold to ask": record while the button is held, then /api/transcribe turns the words into what to find.

import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useCallback, useRef, useState } from 'react';

import { ask } from './api.ts';
import { setPlaybackAudio, stopSpeaking } from './feedback.ts';
import type { AskResult } from './types.ts';

/** Reads a local recording as base64 (no data: prefix). */
async function fileBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('could not read the recording'));
    reader.readAsDataURL(blob);
  });
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

export function useVoiceAsk() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const starting = useRef<Promise<boolean> | null>(null);

  /** Starts recording. Resolves false when the mic isn't allowed. */
  const begin = useCallback(() => {
    starting.current = (async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return false;
      stopSpeaking();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setListening(true);
      return true;
    })().catch(() => false);
    return starting.current;
  }, [recorder]);

  /** Stops recording without sending it (a short tap, not a hold). */
  const cancel = useCallback(async () => {
    if (await starting.current) await recorder.stop().catch(() => undefined);
    setListening(false);
    await setPlaybackAudio();
  }, [recorder]);

  /** Stops recording and sends it; resolves to what was said and the thing to find. */
  const finish = useCallback(async (): Promise<AskResult> => {
    const ok = await starting.current;
    if (!ok) throw new Error('microphone not allowed');
    await recorder.stop();
    setListening(false);
    await setPlaybackAudio();
    const uri = recorder.uri;
    if (!uri) throw new Error('nothing recorded');
    setThinking(true);
    try {
      return await ask({ audio: await fileBase64(uri) });
    } finally {
      setThinking(false);
    }
  }, [recorder]);

  return { begin, finish, cancel, listening, thinking };
}
