import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScoutLogo } from '@/components/scout-logo';
import { StickerButton } from '@/components/sticker-button';
import { pink } from '@/theme/colors';

const QUICK_PICKS = ['water bottle', 'door', 'keys', 'chair'];

export default function HomeScreen() {
  const router = useRouter();
  const [target, setTarget] = useState('water bottle');

  const go = (what: string) => {
    const t = what.trim();
    if (t) router.push({ pathname: '/guide', params: { target: t } });
  };

  return (
    // Magic tap (two-finger double tap with VoiceOver) starts guiding from anywhere on the screen.
    <View style={styles.screen} onMagicTap={() => go(target)}>
      <SafeAreaView style={styles.inner}>
        <View style={styles.brand}>
          <ScoutLogo size={112} />
          <Text style={styles.title} accessibilityRole="header">
            Scout
          </Text>
          <Text style={styles.subtitle}>A guide dog in your pocket.</Text>
        </View>

        <StickerButton
          size="big"
          label="Hold to ask"
          onPress={() => go(target)}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: pink.main },
  inner: { flex: 1, paddingHorizontal: 24, gap: 24, justifyContent: 'center' },
  brand: { alignItems: 'center', gap: 6 },
  title: { color: pink.ink, fontSize: 64, fontWeight: '900', fontStyle: 'italic', letterSpacing: -2, marginTop: 8 },
  subtitle: { color: pink.plum, fontSize: 18, fontWeight: '600' },
  bigButtonTarget: { color: pink.petal, fontSize: 17, fontWeight: '600' },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: 10, flexWrap: 'wrap' },
  chip: { backgroundColor: pink.petal, borderRadius: 999, borderWidth: 2, borderColor: pink.ink, paddingHorizontal: 16, paddingVertical: 10 },
  chipOn: { backgroundColor: pink.ink },
  chipText: { color: pink.ink, fontSize: 15, fontWeight: '700' },
  chipTextOn: { color: pink.main },
  input: {
    backgroundColor: pink.mist,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: pink.ink,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 17,
    color: pink.ink,
  },
});
