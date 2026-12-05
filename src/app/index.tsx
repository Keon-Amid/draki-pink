import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScoutLogo } from '@/components/scout-logo';
import { StickerButton } from '@/components/sticker-button';
import { speak } from '@/lib/feedback';
import { useVoiceAsk } from '@/lib/voice-ask';
import { pink } from '@/theme/colors';

const QUICK_PICKS = ['water bottle', 'door', 'keys', 'chair'];
/** Shorter than this is a tap (use the picked target); longer is a hold (listen). */
const HOLD_MS = 400;
const GREETING = 'What do you want to find? Hold anywhere on the screen and say it.';
const HOW_TO = 'Hold anywhere on the screen, say what to find, then let go.';

export default function HomeScreen() {
  const router = useRouter();
  const [target, setTarget] = useState('water bottle');

  const go = (what: string) => {
    const t = what.trim();
    if (t) router.push({ pathname: '/guide', params: { target: t } });
  };

  // Hold to ask: a hold records your voice; a short tap uses the picked or typed target.
  const voice = useVoiceAsk();
  const pressedAt = useRef(0);
  // Scout speaks first, every time Home opens: no need to find a button.
  useFocusEffect(
    useCallback(() => {
      speak(GREETING);
    }, []),
  );
  const onPressIn = () => {
    pressedAt.current = Date.now();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); // "I'm listening"
    void voice.begin();
  };
  /** @param tapAction what a short tap does: the big button starts the picked target, the rest of the screen explains. */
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

  return (
    // The whole screen is the button: hold anywhere to talk (blind users can't find a button). Magic tap (two-finger
    // double tap with VoiceOver) starts guiding from anywhere.
    <Pressable
      style={styles.screen}
      onMagicTap={() => go(target)}
      onPressIn={onPressIn}
      onPressOut={() => void onPressOut(() => speak(HOW_TO))}
      accessibilityLabel={HOW_TO}>
      <SafeAreaView style={styles.inner}>
        <View style={styles.brand}>
          <ScoutLogo size={104} />
          <Text style={styles.title} accessibilityRole="header">
            Scout
          </Text>
          <Text style={styles.subtitle}>A guide dog in your pocket.</Text>
        </View>

        <StickerButton
          size="big"
          label={voice.listening ? 'Listening…' : voice.thinking ? 'One moment…' : 'Hold to ask'}
          onPress={() => undefined}
          onPressIn={onPressIn}
          onPressOut={() => void onPressOut(() => go(target))}
          accessibilityLabel={`Ask Scout. Finds ${target}`}
          accessibilityHint="Scout walks you to it with vibration and voice">
          <Text style={styles.bigButtonTarget}>finds “{target}”</Text>
        </StickerButton>

        <View style={styles.chips}>
          {QUICK_PICKS.map((p) => {
            const on = p === target;
            return (
              <Pressable
                key={p}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => setTarget(p)}
                accessibilityRole="button"
                accessibilityLabel={`Find ${p}`}
                accessibilityState={{ selected: on }}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{p}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          style={styles.input}
          value={target}
          onChangeText={setTarget}
          onSubmitEditing={() => go(target)}
          placeholder="or type anything"
          placeholderTextColor={pink.plum}
          returnKeyType="go"
          accessibilityLabel="What to find"
        />
      </SafeAreaView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: pink.main },
  inner: { flex: 1, paddingHorizontal: 24, gap: 24, justifyContent: 'center' },
  brand: { alignItems: 'center', gap: 6 },
  title: { color: pink.ink, fontSize: 52, fontWeight: '800', letterSpacing: -1.5, marginTop: 12 },
  subtitle: { color: pink.plum, fontSize: 17, fontWeight: '500' },
  bigButtonTarget: { color: pink.main, fontSize: 16, fontWeight: '500' },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: 10, flexWrap: 'wrap' },
  chip: { backgroundColor: pink.petal, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  chipOn: { backgroundColor: pink.ink },
  chipText: { color: pink.ink, fontSize: 15, fontWeight: '600' },
  chipTextOn: { color: pink.main },
  input: {
    backgroundColor: pink.mist,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 17,
    color: pink.ink,
  },
});
