import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { numeral } from '@/lib/format';
import { colors } from '@/lib/theme';
import type { Assets, Hero, Item } from '@/lib/types';

export function Avatar({ uri, size }: { uri?: string | null; size: number }) {
  return <Image source={uri} style={{ width: size, height: size, borderRadius: size / 5, backgroundColor: colors.raised }} />;
}

export function HeroIcon({ hero, size }: { hero?: Hero; size: number }) {
  return (
    <Image
      source={hero?.icon}
      accessibilityLabel={hero?.name ?? 'Unknown hero'}
      contentFit="cover"
      style={{ width: size, height: size, borderRadius: size / 5, backgroundColor: colors.raised }}
    />
  );
}

/** Small tier badge with the subrank numeral under it, for a tier * 10 + subrank value. */
export function RankIcon({ badge, ranks }: { badge: number; ranks: Assets['ranks'] }) {
  const rank = ranks[Math.floor(badge / 10)];
  const sub = numeral(badge % 10);
  if (!rank) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${rank.name} ${sub}`} style={styles.rank}>
      <Image source={rank.icon} contentFit="contain" style={{ width: 36, height: 28 }} />
      <Text style={styles.rankText}>{sub}</Text>
    </View>
  );
}

const ITEMS_PER_LINE = 12; // a full build
const ITEM_GAP = 3;
const CARD_INSET = 56; // 16 screen padding + 12 card padding, both sides

export function ItemRow({ items }: { items: Item[] }) {
  const { width } = useWindowDimensions();
  const size = Math.min(32, Math.floor((width - CARD_INSET - ITEM_GAP * (ITEMS_PER_LINE - 1)) / ITEMS_PER_LINE));
  return (
    <View style={styles.items}>
      {items.map((item) => (
        <View key={item.id} style={{ width: size, height: size, borderRadius: 5, padding: 2, backgroundColor: colors[item.slot] }}>
          <Image source={item.icon} accessibilityLabel={item.name} contentFit="contain" style={{ flex: 1 }} />
        </View>
      ))}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.message}>{text}</Text>
      {onRetry && (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: ITEM_GAP },
  rank: { width: 36, alignItems: 'center' },
  rankText: { color: colors.muted, fontSize: 11, fontWeight: '600', lineHeight: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  message: { color: colors.muted, fontSize: 16, textAlign: 'center' },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 12 },
  buttonText: { color: colors.bg, fontSize: 16, fontWeight: '600' },
});
