// Scout's button: a solid pill with a calm press (slight shrink and fade) and a light haptic.

import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { pink } from '@/theme/colors';

type Props = {
  label: string;
  onPress: () => void;
  /** Optional, for press-and-hold buttons (hold to ask). */
  onPressIn?: () => void;
  onPressOut?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  tone?: 'ink' | 'mist';
  size?: 'big' | 'normal';
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function StickerButton({ label, onPress, onPressIn, onPressOut, accessibilityLabel, accessibilityHint, tone = 'ink', size = 'normal', style, children }: Props) {
  const ink = tone === 'ink';
  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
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
        pressed && styles.pressed,
        style,
      ]}>
      <Text style={[styles.label, size === 'big' && styles.bigLabel, { color: ink ? pink.mist : pink.ink }]}>{label}</Text>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: { borderRadius: 32, paddingVertical: 40, gap: 6 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  label: { fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  bigLabel: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
});
