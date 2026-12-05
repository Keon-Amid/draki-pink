// The signature press: a pill with a hard Plum shadow that sinks 4px into its shadow when pressed,
// with a light haptic.

import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { pink } from '@/theme/colors';

type Props = {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  tone?: 'ink' | 'mist';
  size?: 'big' | 'normal';
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function StickerButton({ label, onPress, accessibilityLabel, accessibilityHint, tone = 'ink', size = 'normal', style, children }: Props) {
  const ink = tone === 'ink';
  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.base,
        size === 'big' && styles.big,
        { backgroundColor: ink ? pink.ink : pink.mist },
        pressed ? styles.pressed : styles.raised,
        style,
      ]}>
      <Text style={[styles.label, size === 'big' && styles.bigLabel, { color: ink ? pink.main : pink.ink }]}>{label}</Text>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    borderWidth: 2,
    borderColor: pink.ink,
    paddingVertical: 18,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: { borderRadius: 40, paddingVertical: 48, gap: 6 },
  raised: {
    shadowColor: pink.plum,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    transform: [{ translateX: 0 }, { translateY: 0 }],
  },
  pressed: { shadowOpacity: 0, transform: [{ translateX: 4 }, { translateY: 4 }] },
  label: { fontSize: 22, fontWeight: '800' },
  bigLabel: { fontSize: 38, fontWeight: '900', letterSpacing: -0.5 },
});
