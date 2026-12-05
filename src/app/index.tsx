import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pink } from '@/theme/colors';

const QUICK_PICKS = ['water bottle', 'door', 'chair'];

export default function HomeScreen() {
  const router = useRouter();
  const [target, setTarget] = useState('water bottle');

  const go = (what: string) => {
    const t = what.trim();
    if (t) router.push({ pathname: '/guide', params: { target: t } });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title} accessibilityRole="header">
        Guide
      </Text>
      <Text style={styles.subtitle}>Say what you want to find. Your phone walks you there.</Text>

      <Pressable
        style={({ pressed }) => [styles.bigButton, pressed && styles.bigButtonPressed]}
        onPress={() => go(target)}
        accessibilityRole="button"
        accessibilityLabel={`Hold to ask. Finds ${target}`}
        accessibilityHint="Starts guiding you to the object">
        <Text style={styles.bigButtonText}>Hold to ask</Text>
        <Text style={styles.bigButtonTarget}>finds “{target}”</Text>
      </Pressable>

      <View style={styles.chips}>
        {QUICK_PICKS.map((p) => (
          <Pressable
            key={p}
            style={[styles.chip, p === target && styles.chipOn]}
            onPress={() => setTarget(p)}
            accessibilityRole="button"
            accessibilityLabel={`Find ${p}`}
            accessibilityState={{ selected: p === target }}>
            <Text style={[styles.chipText, p === target && styles.chipTextOn]}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.input}
        value={target}
        onChangeText={setTarget}
        onSubmitEditing={() => go(target)}
        placeholder="or type anything"
        placeholderTextColor={pink.deep}
        returnKeyType="go"
        accessibilityLabel="What to find"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: pink.hot, padding: 24, gap: 20, justifyContent: 'center' },
  title: { color: pink.white, fontSize: 48, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: pink.white, fontSize: 18, textAlign: 'center', opacity: 0.95 },
  bigButton: {
    backgroundColor: pink.white,
    borderRadius: 40,
    paddingVertical: 64,
    alignItems: 'center',
    gap: 8,
  },
  bigButtonPressed: { backgroundColor: pink.soft },
  bigButtonText: { color: pink.hot, fontSize: 40, fontWeight: '800' },
  bigButtonTarget: { color: pink.deep, fontSize: 18 },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: 10, flexWrap: 'wrap' },
  chip: { backgroundColor: pink.soft, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
  chipOn: { backgroundColor: pink.white },
  chipText: { color: pink.ink, fontSize: 17, fontWeight: '600' },
  chipTextOn: { color: pink.hot },
  input: {
    backgroundColor: pink.blush,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 18,
    color: pink.ink,
  },
});
