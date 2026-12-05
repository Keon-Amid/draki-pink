import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScoutLogo } from '@/components/scout-logo';
import { StickerButton } from '@/components/sticker-button';
import { FRAME_QUALITY, PICTURE_SIZES } from '@/lib/feel';
import type { Direction } from '@/lib/steer';
import type { Nearness } from '@/lib/types';
import type { LookResult } from '@/lib/types';
import { useGuide } from '@/lib/use-guide';
import { ScoutDepthView, depthAvailable, metersToNearness, metersToSteps, type ScoutDepthViewRef } from '../../modules/scout-depth';
import { pink } from '@/theme/colors';

/** Hot and cold: the closer you get, the thicker the pink glow around the camera. Pink means "warmer". */
const GLOW: Record<Nearness | 'none', number> = { none: 6, far: 12, mid: 22, near: 38, reach: 60 };
const ARROW: Record<Direction, string> = { left: '←', slight_left: '↖', ahead: '↑', slight_right: '↗', right: '→' };

export default function GuideScreen() {
  const router = useRouter();
  const { target = 'water bottle' } = useLocalSearchParams<{ target?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const depthCam = useRef<ScoutDepthViewRef>(null);
  const [meters, setMeters] = useState<number | null>(null);
  // Small photos upload fast; the model only needs ~512 px. Picked from what this phone's camera offers.
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const pickPictureSize = useCallback(async () => {
    const sizes = (await camera.current?.getAvailablePictureSizesAsync().catch(() => [])) ?? [];
    setPictureSize(PICTURE_SIZES.find((p) => sizes.includes(p)));
  }, []);

  const capture = useCallback(async () => {
    // LiDAR iPhones with a build that has the ScoutDepth module: the ARKit camera gives frames and real distance.
    if (depthAvailable) return (await depthCam.current?.takeFrame(768, 0.3)) ?? null;
    const photo = await camera.current?.takePictureAsync({ base64: true, quality: FRAME_QUALITY, shutterSound: false });
    return photo?.base64 ?? null;
  }, []);
  // Real distance at the center of the found box replaces the model's guess at "how near".
  const refine = useCallback(async (result: LookResult): Promise<LookResult> => {
    if (!depthAvailable || !result.found || !result.box) return result;
    const { x, y, w, h } = result.box;
    const m = (await depthCam.current?.depthAt(x + w / 2, y + h / 2)) ?? null;
    setMeters(m);
    return m === null ? result : { ...result, near: metersToNearness(m) };
  }, []);
  const { state, start, stop } = useGuide(capture, depthAvailable ? refine : undefined);

  const granted = permission?.granted ?? false;
  useEffect(() => {
    if (granted) start(target);
    return () => stop();
  }, [granted, target, start, stop]);

  const leave = () => {
    stop();
    router.back();
  };

  if (!permission) return <View style={styles.screen} />;

  if (!granted) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <ScoutLogo size={96} />
        <Text style={styles.askText}>Scout needs the camera to find things.</Text>
        <StickerButton label="Allow camera" onPress={requestPermission} />
      </SafeAreaView>
    );
  }

  const arrived = state.phase === 'arrived';
  const box = state.last?.found ? state.last.box : null;
  const near = state.cue?.near ?? null;
  const direction = state.cue?.direction ?? null;
  const cueText = state.cue?.words ?? `Looking for ${target}`;

  return (
    <View style={styles.screen} onMagicTap={arrived ? () => start(target) : leave}>
      {depthAvailable ? (
        <ScoutDepthView ref={depthCam} style={StyleSheet.absoluteFill} />
      ) : (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          animateShutter={false}
          pictureSize={pictureSize}
          onCameraReady={pickPictureSize}
        />
      )}

      {box && !arrived && (
        <View
          pointerEvents="none"
          accessible={false}
          style={[styles.box, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }]}
        />
      )}

      {/* the hot-and-cold glow */}
      <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, styles.glow, { borderWidth: GLOW[near ?? 'none'] }]} />

      {arrived ? (
        <SafeAreaView style={[StyleSheet.absoluteFill, styles.arrived]}>
          <ScoutLogo size={128} />
          <Text style={styles.gotIt} accessibilityRole="header">
            Got it!
          </Text>
          <Text style={styles.arrivedWords} accessibilityLiveRegion="polite">
            {cueText}
          </Text>
          <Text style={styles.arrivedLabel}>{state.last?.label ?? target}</Text>
          <View style={styles.actions}>
            <StickerButton label="Again" tone="mist" onPress={() => start(target)} style={styles.flex} accessibilityLabel="Find it again" />
            <StickerButton label="Done" onPress={leave} style={styles.flex} />
          </View>
        </SafeAreaView>
      ) : (
        <SafeAreaView style={styles.overlay} pointerEvents="box-none">
          <View style={styles.panel}>
            <Text style={styles.target} accessibilityRole="header">
              Finding “{target}”
            </Text>
            <View style={styles.cueRow}>
              {direction && (
                <Text style={styles.arrow} accessible={false}>
                  {ARROW[direction]}
                </Text>
              )}
              <Text style={styles.cue} accessibilityLiveRegion="polite" accessibilityLabel={cueText}>
                {cueText}
              </Text>
            </View>
          </View>

          <View style={styles.bottom}>
            <View style={styles.stat} accessible accessibilityLabel={metaLabel(state.secondsPerLook, state.last?.model, state.mock)}>
              <Text style={styles.statNumber}>{state.secondsPerLook === null ? '…' : state.secondsPerLook.toFixed(1)}</Text>
              <Text style={styles.statLabel}>
                sec per look{state.last ? ` · ${state.last.model}` : ''}
                {state.mock ? ' · demo data' : ''}
              </Text>
              {depthAvailable && meters !== null && (
                <Text style={styles.statLabel}>
                  LiDAR: {meters.toFixed(1)} m · about {metersToSteps(meters)} {metersToSteps(meters) === 1 ? 'step' : 'steps'}
                </Text>
              )}
              {state.error && <Text style={styles.statLabel}>Trouble: {state.error}</Text>}
            </View>
            <StickerButton label="Stop" onPress={leave} accessibilityLabel="Stop guiding" style={styles.stop} />
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

function metaLabel(seconds: number | null, model: string | undefined, mock: boolean) {
  if (seconds === null) return 'Starting';
  return `${seconds.toFixed(1)} seconds per look${model ? `, model ${model}` : ''}${mock ? ', demo data' : ''}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: pink.main },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 20 },
  flex: { flex: 1 },
  askText: { color: pink.ink, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  glow: { borderColor: pink.main, borderRadius: 0 },
  box: {
    position: 'absolute',
    borderWidth: 4,
    borderColor: pink.main,
    borderRadius: 16,
    backgroundColor: 'rgba(255,186,255,0.18)',
  },
  overlay: { flex: 1, justifyContent: 'space-between', padding: 20 },
  panel: { backgroundColor: pink.mist, borderRadius: 28, padding: 20, gap: 6 },
  target: { color: pink.plum, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2 },
  cueRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  arrow: { color: pink.fuchsia, fontSize: 56, fontWeight: '700', lineHeight: 62 },
  cue: { flex: 1, color: pink.ink, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  stat: { flex: 1, backgroundColor: pink.mist, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 18 },
  statNumber: { color: pink.ink, fontSize: 40, fontWeight: '800', letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  statLabel: { color: pink.plum, fontSize: 13, fontWeight: '600' },
  stop: { paddingHorizontal: 32 },
  arrived: { backgroundColor: pink.main, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  gotIt: { color: pink.ink, fontSize: 60, fontWeight: '800', letterSpacing: -2 },
  arrivedWords: { color: pink.ink, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  arrivedLabel: { color: pink.plum, fontSize: 17, fontWeight: '600', textAlign: 'center', marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
});
