import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScoutLogo } from '@/components/scout-logo';
import { speak } from '@/lib/feedback';
import { useVoiceAsk } from '@/lib/voice-ask';
import { pink } from '@/theme/colors';

const QUICK: { label: string; target: string; icon: SFSymbol }[] = [
  { label: 'Bottle', target: 'water bottle', icon: 'waterbottle.fill' },
  { label: 'Door', target: 'door', icon: 'door.left.hand.open' },
  { label: 'Keys', target: 'keys', icon: 'key.fill' },
  { label: 'Chair', target: 'chair', icon: 'chair.fill' },
];
/** Shorter than this is a tap (use the last target); longer is a hold (listen). */
const HOLD_MS = 400;
const MIC = 196;
const GREETING = 'What do you want to find? Hold anywhere on the screen and say it.';
const HOW_TO = 'Hold anywhere on the screen, say what to find, then let go.';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [target, setTarget] = useState('water bottle');

  const go = (what: string) => {
    const t = what.trim();
    if (t) router.push({ pathname: '/guide', params: { target: t } });
  };

  // Hold to ask: a hold records your voice; a short tap repeats the last target.
  const voice = useVoiceAsk();
  const pressedAt = useRef(0);
  // Scout speaks first, every time Home opens: no need to find a button (edan).
  useFocusEffect(
    useCallback(() => {
      speak(GREETING);
    }, []),
  );
  const onPressIn = () => {
    pressedAt.current = Date.now();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void voice.begin();
  };
  /** @param tapAction what a short tap does: the mic button starts the last target, the rest of the screen explains. */
  const onPressOut = async (tapAction: () => void) => {
    if (Date.now() - pressedAt.current < HOLD_MS) {
      await voice.cancel();
      tapAction();
      return;
    }
    try {
      const heard = await voice.finish();
      if (heard.target) {
        setTarget(heard.target);
        go(heard.target);
      } else {
        speak(heard.text ? `I heard: ${heard.text}. ${HOW_TO}` : `I did not hear anything. ${HOW_TO}`);
      }
    } catch {
      speak('Sorry, I could not hear that. Try again.');
    }
  };

  // A soft ring breathes out from the button while it listens.
  const ring = useSharedValue(0);
  const listening = voice.listening;
  useEffect(() => {
    if (listening) ring.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false);
    else {
      cancelAnimation(ring);
      ring.value = 0;
    }
  }, [listening, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value) * (ring.value > 0 ? 1 : 0), transform: [{ scale: 1 + ring.value * 0.38 }] }));

  const status = voice.listening ? 'Listening…' : voice.thinking ? 'One moment…' : 'Hold to ask';

  return (
    // The whole screen is the button: hold anywhere to talk (blind users can't find a button). Magic tap (two-finger
    // double tap with VoiceOver) starts guiding from anywhere.
    <Pressable
      style={{ flex: 1, backgroundColor: pink.main, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, paddingHorizontal: 24 }}
      onMagicTap={() => go(target)}
      onPressIn={onPressIn}
      onPressOut={() => void onPressOut(() => speak(HOW_TO))}
      accessibilityLabel={HOW_TO}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ScoutLogo size={44} />
        <Text style={{ color: pink.ink, fontSize: 24, fontWeight: '800', letterSpacing: -0.6 }} accessibilityRole="header">
          Scout
        </Text>
      </View>

      <View style={{ flex: 1, justifyContent: 'center', gap: 40 }}>
        <View style={{ gap: 10 }}>
          <Text style={{ color: pink.ink, fontSize: 38, fontWeight: '800', letterSpacing: -1.4, lineHeight: 42 }}>
            What are we{'\n'}looking for?
          </Text>
          <Text style={{ color: pink.plum, fontSize: 17, fontWeight: '500', lineHeight: 23 }}>
            Hold anywhere and say it.{'\n'}Scout walks you there.
          </Text>
        </View>

        <View style={{ alignItems: 'center', gap: 18 }}>
          <View style={{ width: MIC, height: MIC, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              pointerEvents="none"
              style={[{ position: 'absolute', width: MIC, height: MIC, borderRadius: MIC / 2, backgroundColor: pink.fuchsia }, ringStyle]}
            />
            <Pressable
              onPressIn={onPressIn}
              onPressOut={() => void onPressOut(() => go(target))}
              accessibilityRole="button"
              accessibilityLabel={`Ask Scout. Hold and say what to find. A tap finds ${target}`}
              style={({ pressed }) => ({
                width: MIC,
                height: MIC,
                borderRadius: MIC / 2,
                backgroundColor: listening ? pink.fuchsia : pink.ink,
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 16px 36px rgba(45,10,43,0.30)',
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}>
              <SymbolView name={voice.thinking ? 'ellipsis' : 'mic.fill'} size={68} tintColor={pink.main} weight="semibold" />
            </Pressable>
          </View>
          <Text style={{ color: pink.ink, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 }} accessibilityLiveRegion="polite">
            {status}
          </Text>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={{ color: pink.plum, fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }}>Quick find</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {QUICK.map((q) => (
            <Pressable
              key={q.target}
              onPress={() => {
                void Haptics.selectionAsync();
                setTarget(q.target);
                go(q.target);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Find ${q.target}`}
              style={({ pressed }) => ({
                flex: 1,
                backgroundColor: pressed ? pink.petal : pink.mist,
                borderRadius: 20,
                borderCurve: 'continuous',
                paddingVertical: 16,
                alignItems: 'center',
                gap: 8,
              })}>
              <SymbolView name={q.icon} size={26} tintColor={pink.ink} />
              <Text style={{ color: pink.ink, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                {q.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Pressable>
  );
}
