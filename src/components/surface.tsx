// A floating panel: Apple's liquid glass where the phone supports it, otherwise a near-opaque Mist card.

import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

const canUseGlass = (() => {
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

export function Surface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const base: ViewStyle = { borderRadius: 28, borderCurve: 'continuous', padding: 18 };
  if (canUseGlass) return <GlassView style={[base, style]}>{children}</GlassView>;
  return (
    <View style={[base, { backgroundColor: 'rgba(255,242,255,0.94)', boxShadow: '0 8px 24px rgba(45,10,43,0.18)' }, style]}>
      {children}
    </View>
  );
}
