import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FRAME_QUALITY } from '@/lib/feel';
import { useGuide } from '@/lib/use-guide';
import { pink } from '@/theme/colors';

export default function GuideScreen() {
  const router = useRouter();
  const { target = 'water bottle' } = useLocalSearchParams<{ target?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);

  const capture = useCallback(async () => {
    const photo = await camera.current?.takePictureAsync({ base64: true, quality: FRAME_QUALITY, shutterSound: false });
    return photo?.base64 ?? null;
  }, []);
  const { state, start, stop } = useGuide(capture);

  const granted = permission?.granted ?? false;
  useEffect(() => {
    if (granted) start(target);
    return () => stop();
  }, [granted, target, start, stop]);

  if (!permission) return <View style={styles.screen} />;

  if (!granted) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <Text style={styles.cue}>Guide needs the camera to find things.</Text>
        <Pressable style={styles.button} onPress={requestPermission} accessibilityRole="button" accessibilityLabel="Allow camera">
          <Text style={styles.buttonText}>Allow camera</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const box = state.last?.found ? state.last.box : null;
  const cueText =
    state.phase === 'arrived' ? state.cue?.words ?? 'Got it' : state.cue?.words ?? `Looking for ${target}`;

  return (
    <View style={styles.screen}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" animateShutter={false} />

      {box && (
        <View
          pointerEvents="none"
          accessible={false}
          style={[
            styles.box,
            { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` },
          ]}
        />
      )}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.panel}>
          <Text style={styles.target} accessibilityRole="header">
            Finding “{target}”
          </Text>
          <Text style={styles.cue} accessibilityLiveRegion="polite" accessibilityLabel={cueText}>
            {cueText}
          </Text>
          <Text style={styles.meta} accessibilityLabel={metaLabel(state.secondsPerLook, state.last?.model, state.mock)}>
            {state.secondsPerLook === null ? '…' : `${state.secondsPerLook.toFixed(1)} s per look`}
            {state.last ? ` · ${state.last.model}` : ''}
            {state.mock ? ' · demo data' : ''}
          </Text>
          {state.error && <Text style={styles.meta}>Trouble: {state.error}</Text>}
        </View>

        <View style={styles.actions}>
          {state.phase === 'arrived' && (
            <Pressable style={styles.button} onPress={() => start(target)} accessibilityRole="button" accessibilityLabel="Find it again">
              <Text style={styles.buttonText}>Again</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.button, styles.stop]}
            onPress={() => {
              stop();
              router.back();
            }}
            accessibilityRole="button"
            accessibilityLabel="Stop guiding">
            <Text style={[styles.buttonText, styles.stopText]}>Stop</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function metaLabel(seconds: number | null, model: string | undefined, mock: boolean) {
  if (seconds === null) return 'Starting';
  return `${seconds.toFixed(1)} seconds per look${model ? `, model ${model}` : ''}${mock ? ', demo data' : ''}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: pink.hot },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 20 },
  overlay: { flex: 1, justifyContent: 'space-between', padding: 16 },
  panel: { backgroundColor: pink.hot, borderRadius: 28, padding: 20, gap: 6 },
  target: { color: pink.white, fontSize: 18, fontWeight: '600', opacity: 0.9 },
  cue: { color: pink.white, fontSize: 38, fontWeight: '800', textAlign: 'center' },
  meta: { color: pink.white, fontSize: 15, opacity: 0.9, textAlign: 'center' },
  box: { position: 'absolute', borderWidth: 5, borderColor: pink.hot, borderRadius: 14, backgroundColor: 'rgba(255,61,139,0.15)' },
  actions: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, backgroundColor: pink.white, borderRadius: 999, paddingVertical: 22, alignItems: 'center' },
  buttonText: { color: pink.hot, fontSize: 24, fontWeight: '800' },
  stop: { backgroundColor: pink.deep },
  stopText: { color: pink.white },
});
