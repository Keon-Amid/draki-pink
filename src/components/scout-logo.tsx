// Scout's mark: a guide dog in its harness. The drawing is the "dog-service" icon from Pictogrammers'
// Material Design Icons (Apache 2.0, assets/images/scout-mark.svg), rendered in Ink at 512 px.

import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { pink } from '@/theme/colors';

export function ScoutLogo({ size = 96, badge = true }: { size?: number; badge?: boolean }) {
  const mark = (
    <Image
      source={require('../../assets/images/scout-mark.png')}
      style={{ width: badge ? size * 0.62 : size, height: badge ? size * 0.62 : size }}
      contentFit="contain"
      accessibilityLabel="Scout logo, a guide dog in harness"
    />
  );
  if (!badge) return mark;
  return <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>{mark}</View>;
}

const styles = StyleSheet.create({
  badge: { backgroundColor: pink.mist, alignItems: 'center', justifyContent: 'center' },
});
