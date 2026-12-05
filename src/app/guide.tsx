import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScoutLogo } from '@/components/scout-logo';
import { StickerButton } from '@/components/sticker-button';
import { Surface } from '@/components/surface';
import { FRAME_QUALITY, PICTURE_SIZES } from '@/lib/feel';
import type { Direction } from '@/lib/steer';
import type { LookDetail, LookResult, Nearness, Obstacle } from '@/lib/types';
import { speak } from '@/lib/feedback';
import { warm } from '@/lib/human-voice';
import { ago, memoryIsOn, recall, remember, type Sighting } from '@/lib/memory';
import { HFOV_169, HFOV_43, angleTo, emptyLock, observe, trackedLook, type Lock } from '@/lib/lock';
import { useGuide } from '@/lib/use-guide';
import { useHeading } from '@/lib/use-heading';
import { pink } from '@/theme/colors';

import { ScoutDepthView, depthAvailable, metersToNearness, metersToSteps, type ScoutDepthViewRef } from '../../modules/scout-depth';

/** The motion lock can be left out of a build with EXPO_PUBLIC_MOTION_LOCK=0 (it then steers by model answers alone). */
const MOTION_LOCK = process.env.EXPO_PUBLIC_MOTION_LOCK !== '0';

/** Hot and cold: the closer you get, the thicker the pink glow around the camera. Pink means "warmer". */
const GLOW: Record<Nearness | 'none', number> = { none: 0, far: 10, mid: 20, near: 34, reach: 54 };
const ARROW: Record<Direction, SFSymbol> = {
  left: 'arrow.left',
  slight_left: 'arrow.up.left',
  ahead: 'arrow.up',
  slight_right: 'arrow.up.right',
  right: 'arrow.right',
};

export default function GuideScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { target = 'water bottle' } = useLocalSearchParams<{ target?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const depthCam = useRef<ScoutDepthViewRef>(null);
  const frameIds = useRef(new Map<string, number>()); // photo -> its LiDAR frame id
  const recentMeters = useRef<number[]>([]);
  const [meters, setMeters] = useState<number | null>(null);
  // Small photos upload fast; the model only needs ~512 px. Picked from what this phone's camera offers.
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const pickPictureSize = useCallback(async () => {
    const sizes = (await camera.current?.getAvailablePictureSizesAsync().catch(() => [])) ?? [];
    setPictureSize(PICTURE_SIZES.find((p) => sizes.includes(p)));
  }, []);

  // How closely to look. Searching, or still far: a sharp frame at full detail, because a bottle across a room is tiny.
  // Close (a step or two away): a small frame at low detail, which is quicker and plenty.
  const detail = useRef<LookDetail>('high');
  // The motion lock (lock.ts): once a look has seen the target, the phone's own turn sensor keeps track of which way
  // it is, so the cue follows the phone at once instead of waiting ~2 s for the next answer.
  const heading = useHeading();
  const lock = useRef<Lock>(emptyLock());
  const frameHeadings = useRef(new Map<string, number>()); // photo -> the heading it was taken at
  const liveAngle = useRef<number | null>(null); // degrees from where the phone points to the locked target, right now
  const obstacleRun = useRef(0); // model looks in a row that reported something in the way
  const lastObstacle = useRef<Obstacle | null>(null);
  const hfov = depthAvailable ? HFOV_43 : HFOV_169;
  const noteHeading = (image: string | null, at: number | null) => {
    if (!image || at === null) return;
    frameHeadings.current.set(image, at);
    if (frameHeadings.current.size > 8) frameHeadings.current.delete(frameHeadings.current.keys().next().value!);
  };
  const capture = useCallback(async () => {
    const h0 = heading.now();
    // LiDAR iPhones with a build that has the ScoutDepth module: the ARKit camera gives frames and real distance.
    if (depthAvailable) {
      const sharp = detail.current === 'high';
      const image = (await depthCam.current?.takeFrame(sharp ? 1280 : 768, sharp ? 0.55 : 0.5)) ?? null;
      const id = image ? await depthCam.current?.lastFrameId().catch(() => undefined) : undefined;
      if (image && id !== undefined) {
        frameIds.current.set(image, id);
        if (frameIds.current.size > 8) frameIds.current.delete(frameIds.current.keys().next().value!);
      }
      noteHeading(image, h0); // the ARKit frame is the one on screen when asked
      return image;
    }
    const photo = await camera.current?.takePictureAsync({ base64: true, quality: FRAME_QUALITY, shutterSound: false });
    const h1 = heading.now();
    // A photo is exposed toward the end of the call, so lean toward the heading at the end.
    noteHeading(photo?.base64 ?? null, h0 !== null && h1 !== null ? 0.3 * h0 + 0.7 * h1 : null);
    return photo?.base64 ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Real distance at the center of the found box replaces the model's guess at "how near".
  // Read from the photo's own depth (not ~2 s later), as the nearest quarter of the box, then the median of the
  // last 3 readings so one bad one can't flip the distance.
  const withDepth = useCallback(async (result: LookResult, image: string): Promise<LookResult> => {
    const id = frameIds.current.get(image);
    frameIds.current.delete(image);
    if (!depthAvailable || !result.found || !result.box) return result;
    const { x, y, w, h } = result.box;
    const cam = depthCam.current;
    const raw =
      (id !== undefined ? await cam?.depthInBox(id, x, y, w, h).catch(() => null) : null) ??
      (await cam?.depthAt(x + w / 2, y + h / 2).catch(() => null)) ??
      null;
    if (raw === null) return result;
    const recent = [...recentMeters.current, raw].slice(-3);
    recentMeters.current = recent;
    const m = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)];
    setMeters(m);
    return { ...result, near: metersToNearness(m) };
  }, []);
  // Every model answer: LiDAR distance when there is one, then into the motion lock with the heading its photo had.
  const refine = useCallback(
    async (raw: LookResult, image: string): Promise<LookResult> => {
      const result = await withDepth(raw, image);
      const at = frameHeadings.current.get(image);
      frameHeadings.current.delete(image);
      if (at !== undefined) lock.current = observe(lock.current, result, at, Date.now(), hfov);
      obstacleRun.current = result.obstacle ? obstacleRun.current + 1 : 0;
      lastObstacle.current = result.obstacle ?? null;
      return result;
    },
    [withDepth, hfov],
  );
  // Where the locked target is relative to the phone right now, as a stand-in look. Null without a lock.
  const track = useCallback((): LookResult | null => {
    const h = heading.now();
    liveAngle.current = h === null ? null : angleTo(lock.current, h, Date.now());
    if (h === null) return null;
    return trackedLook(lock.current, h, Date.now(), obstacleRun.current >= 2 ? lastObstacle.current : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { state, start, stop } = useGuide(capture, refine, () => detail.current, MOTION_LOCK ? track : undefined);
  const closeNow = state.cue?.state === 'guide' || state.cue?.state === 'arrived' ? state.cue.near === 'near' || state.cue.near === 'reach' : false;
  useEffect(() => {
    detail.current = closeNow ? 'low' : 'high';
  }, [closeNow]);

  const granted = permission?.granted ?? false;
  useEffect(() => {
    if (granted) {
      lock.current = emptyLock(); // a new search starts with no lock
      frameHeadings.current.clear();
      start(target);
    }
    return () => stop();
  }, [granted, target, start, stop]);

  const leave = () => {
    stop();
    router.back();
  };

  // Scout's memory on Boat: ask where this thing was last seen, and tell it about every real sighting.
  const [memory, setMemory] = useState<Sighting | null>(null);
  const [memoryOn, setMemoryOn] = useState(memoryIsOn());
  useEffect(() => {
    setMemory(null);
    void recall(target).then((s) => {
      setMemory(s);
      setMemoryOn(memoryIsOn());
    });
  }, [target]);
  const rememberedAt = useRef(0);
  const last = state.last;
  useEffect(() => {
    if (state.mock || !last?.found || last.model === 'motion lock' || last.confidence < 0.5 || Date.now() - rememberedAt.current < 3000) return;
    rememberedAt.current = Date.now();
    remember(target, last.label, last.near, meters);
  }, [last, state.mock, target, meters]);
  const memoryLine = memory?.label ? `Last seen ${ago(memory.ageSeconds ?? 0)}: ${memory.label}` : null;
  // Still searching after a few seconds: say where it was last time, once.
  const stillSearching = state.phase === 'guiding' && (!state.cue || state.cue.state === 'search');
  const hinted = useRef(false);
  useEffect(() => {
    if (!memoryLine || !stillSearching || hinted.current) return;
    const t = setTimeout(() => {
      hinted.current = true;
      speak(`${memoryLine}. Keep turning slowly.`);
    }, 6000);
    return () => clearTimeout(t);
  }, [memoryLine, stillSearching]);

  // Every step out loud: once it's found, say what to do next (after the arrival cue has been heard).
  const foundLine = `You found the ${target}. Tap the screen when you have it, and I'll be ready for the next thing.`;
  const lookingLine = `Still looking for ${target}. Turn slowly.`;
  // Fetch the human voice for the lines this screen will say, before they're needed.
  useEffect(() => {
    warm([foundLine, lookingLine]);
  }, [foundLine, lookingLine]);
  useEffect(() => {
    if (memoryLine) warm([`${memoryLine}. Keep turning slowly.`]);
  }, [memoryLine]);
  const arrivedNow = state.phase === 'arrived';
  useEffect(() => {
    if (!arrivedNow) return;
    const t = setTimeout(() => speak(foundLine), 2600);
    return () => clearTimeout(t);
  }, [arrivedNow, foundLine]);

  // No camera yet: say so, so a blind person isn't left with a silent screen.
  const needsCamera = permission !== null && !permission.granted;
  useEffect(() => {
    if (needsCamera) speak('Scout needs the camera to find things. Tap the bottom of the screen to allow it.');
  }, [needsCamera]);

  if (!permission) return <View style={{ flex: 1, backgroundColor: pink.main }} />;

  if (!granted) {
    return (
      <View style={{ flex: 1, backgroundColor: pink.main, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 }}>
        <ScoutLogo size={120} />
        <Text style={{ color: pink.ink, fontSize: 26, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 }}>
          Scout needs the camera to find things
        </Text>
        <StickerButton label="Allow camera" onPress={requestPermission} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  const arrived = state.phase === 'arrived';
  const locked = state.last?.model === 'motion lock';
  const rawBox = state.last?.found ? state.last.box : null;
  // With a lock, draw the box where the target really is in the picture right now (or not at all when it's out of view).
  const box =
    rawBox && locked && liveAngle.current !== null
      ? Math.abs(liveAngle.current) < hfov / 2
        ? { ...rawBox, x: Math.min(1 - rawBox.w, Math.max(0, 0.5 + liveAngle.current / hfov - rawBox.w / 2)) }
        : null
      : rawBox;
  const near = state.cue?.near ?? null;
  const direction = state.cue?.direction ?? null;
  const searching = !state.cue || state.cue.state === 'search' || state.cue.state === 'hold';
  const cueText = state.cue?.words ?? 'Looking around…';
  const steps = meters !== null ? metersToSteps(meters) : null;

  if (arrived) {
    return (
      <Pressable
        style={{ flex: 1, backgroundColor: pink.main, paddingTop: insets.top, paddingBottom: insets.bottom + 16, paddingHorizontal: 24 }}
        onPress={leave}
        onMagicTap={() => start(target)}
        accessibilityLabel={`Found the ${target}. Tap when you have it.`}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <View style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: pink.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '0 16px 36px rgba(45,10,43,0.28)' }}>
            <SymbolView name="checkmark" size={60} tintColor={pink.main} weight="bold" />
          </View>
          <Text style={{ color: pink.ink, fontSize: 44, fontWeight: '800', letterSpacing: -1.5, marginTop: 8 }} accessibilityRole="header">
            Got it
          </Text>
          <Text style={{ color: pink.ink, fontSize: 21, fontWeight: '600', textAlign: 'center' }} accessibilityLiveRegion="polite">
            {cueText}
          </Text>
          {!!state.last?.label && (
            <Text style={{ color: pink.plum, fontSize: 16, fontWeight: '500', textAlign: 'center' }} selectable>
              {state.last.label}
            </Text>
          )}
          {memoryOn && !state.mock && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
              <SymbolView name="checkmark.circle.fill" size={16} tintColor={pink.plum} />
              <Text style={{ color: pink.plum, fontSize: 14, fontWeight: '600' }}>Scout will remember where this is</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StickerButton label="Find again" tone="mist" onPress={() => start(target)} style={{ flex: 1 }} />
          <StickerButton label="Done" onPress={leave} style={{ flex: 1 }} />
        </View>
      </Pressable>
    );
  }

  return (
    // Tap anywhere: hear where it is right now. Magic tap or the round button stops.
    <Pressable
      style={{ flex: 1, backgroundColor: pink.ink }}
      onMagicTap={leave}
      onPress={() => speak(searching ? (memoryLine ? `Still looking for ${target}. ${memoryLine}. Turn slowly.` : lookingLine) : cueText)}
      accessibilityLabel={`Guiding to ${target}. Tap to hear where it is.`}>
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

      {box && (
        <View
          pointerEvents="none"
          accessible={false}
          style={{
            position: 'absolute',
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
            borderWidth: 3,
            borderColor: pink.main,
            borderRadius: 18,
            borderCurve: 'continuous',
            backgroundColor: 'rgba(255,186,255,0.14)',
          }}
        />
      )}

      {/* the hot-and-cold glow */}
      <View
        pointerEvents="none"
        accessible={false}
        style={[StyleSheet.absoluteFill, { borderColor: pink.main, borderWidth: GLOW[near ?? 'none'], opacity: 0.92 }]}
      />

      <View style={{ flex: 1, justifyContent: 'space-between', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, paddingHorizontal: 16 }} pointerEvents="box-none">
        <Surface style={{ gap: 12 }}>
          <Text style={{ color: pink.plum, fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }} accessibilityRole="header">
            Finding {target}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: state.cue?.obstacle ? pink.fuchsia : searching ? pink.petal : pink.ink, alignItems: 'center', justifyContent: 'center' }}>
              <SymbolView
                name={state.cue?.obstacle ? 'exclamationmark.triangle.fill' : searching || !direction ? 'viewfinder' : ARROW[direction]}
                size={28}
                tintColor={state.cue?.obstacle ? pink.mist : searching ? pink.ink : pink.main}
                weight="bold"
              />
            </View>
            <Text style={{ flex: 1, color: pink.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 }} accessibilityLiveRegion="polite">
              {cueText}
            </Text>
          </View>
          {memoryLine && searching && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SymbolView name="clock.arrow.circlepath" size={16} tintColor={pink.plum} weight="semibold" />
              <Text style={{ flex: 1, color: pink.plum, fontSize: 14, fontWeight: '600' }} numberOfLines={2}>
                {memoryLine}
              </Text>
            </View>
          )}
        </Surface>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Surface style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 16, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={{ color: pink.ink, fontSize: 30, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
                {state.secondsPerLook === null ? '–' : state.secondsPerLook.toFixed(1)}
              </Text>
              <Text style={{ color: pink.plum, fontSize: 14, fontWeight: '600' }}>sec per look</Text>
            </View>
            <Text style={{ color: pink.plum, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
              {steps !== null && meters !== null
                ? `LiDAR ${meters.toFixed(1)} m · about ${steps} ${steps === 1 ? 'step' : 'steps'}`
                : state.mock
                  ? 'Demo data'
                  : locked
                    ? 'Locked on · tracking live'
                    : (state.last?.model ?? 'Starting')}
              {state.error ? ` · ${state.error}` : ''}
            </Text>
          </Surface>
          <Pressable
            onPress={leave}
            accessibilityRole="button"
            accessibilityLabel="Stop guiding"
            style={({ pressed }) => ({
              width: 68,
              height: 68,
              borderRadius: 34,
              backgroundColor: pink.ink,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px rgba(45,10,43,0.35)',
              transform: [{ scale: pressed ? 0.94 : 1 }],
            })}>
            <SymbolView name="xmark" size={26} tintColor={pink.main} weight="bold" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}
