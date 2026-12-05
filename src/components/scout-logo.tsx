// Scout's logo: a pink dog face, sticker style (2px Ink outlines, hard Plum shadow), drawn with plain views
// so it scales crisply at any size and needs no image asset.

import { StyleSheet, View } from 'react-native';

import { hardShadow, pink } from '@/theme/colors';

export function ScoutLogo({ size = 120 }: { size?: number }) {
  const u = size / 120; // design units: drawn on a 120 x 120 grid
  const border = Math.max(2, 2 * u);
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel="Scout, a pink dog">
      {/* ears */}
      <View style={[styles.ear, { left: 6 * u, top: 18 * u, width: 34 * u, height: 58 * u, borderRadius: 18 * u, borderWidth: border, transform: [{ rotate: '24deg' }] }]} />
      <View style={[styles.ear, { right: 6 * u, top: 18 * u, width: 34 * u, height: 58 * u, borderRadius: 18 * u, borderWidth: border, transform: [{ rotate: '-24deg' }] }]} />
      {/* head */}
      <View style={[styles.head, hardShadow, { left: 20 * u, top: 14 * u, width: 80 * u, height: 86 * u, borderRadius: 40 * u, borderWidth: border }]} />
      {/* eyes */}
      <View style={[styles.ink, { left: 41 * u, top: 44 * u, width: 9 * u, height: 11 * u, borderRadius: 5 * u }]} />
      <View style={[styles.ink, { right: 41 * u, top: 44 * u, width: 9 * u, height: 11 * u, borderRadius: 5 * u }]} />
      {/* snout */}
      <View style={[styles.snout, { left: 40 * u, top: 60 * u, width: 40 * u, height: 30 * u, borderRadius: 16 * u, borderWidth: border }]} />
      {/* nose */}
      <View style={[styles.ink, { left: 51 * u, top: 63 * u, width: 18 * u, height: 12 * u, borderRadius: 7 * u }]} />
      {/* tongue */}
      <View style={[styles.tongue, { left: 54 * u, top: 86 * u, width: 12 * u, height: 16 * u, borderBottomLeftRadius: 7 * u, borderBottomRightRadius: 7 * u, borderWidth: border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ear: { position: 'absolute', backgroundColor: pink.orchid, borderColor: pink.ink },
  head: { position: 'absolute', backgroundColor: pink.mist, borderColor: pink.ink },
  snout: { position: 'absolute', backgroundColor: pink.petal, borderColor: pink.ink },
  ink: { position: 'absolute', backgroundColor: pink.ink },
  tongue: { position: 'absolute', backgroundColor: pink.fuchsia, borderColor: pink.ink, borderTopWidth: 0 },
});
