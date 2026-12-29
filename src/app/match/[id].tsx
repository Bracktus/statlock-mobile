import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroIcon, ItemRow, Loading, Message, RankIcon } from '@/components/ui';
import { getAssets, getMatches, getProfiles } from '@/lib/api';
import { compact, duration, timeAgo } from '@/lib/format';
import { finalBuild } from '@/lib/stats';
import { colors } from '@/lib/theme';
import type { Assets, Match, MatchPlayer } from '@/lib/types';

type Data = { match: Match | null; names: Record<number, string>; assets: Assets };

export default function MatchScreen() {
  const { id, player } = useLocalSearchParams<{ id: string; player?: string }>();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [[match], assets] = await Promise.all([getMatches([Number(id)]), getAssets()]);
      const ids = match?.players.map((p) => p.account_id).filter(Boolean) ?? [];
      const profiles = await getProfiles(ids).catch(() => []);
      setData({
        match: match ?? null,
        assets,
        names: Object.fromEntries(profiles.map((p) => [p.account_id, p.personaname])),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Message text={error} onRetry={load} />;
  if (!data) return <Loading />;
  const { match, names, assets } = data;
  if (!match) return <Message text="Details for this match aren't available yet." onRetry={load} />;

  const viewer = Number(player) || 0;
  // Put the player we came from on the first team shown.
  const first = match.players.find((p) => p.account_id === viewer)?.team ?? 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16, gap: 20 }}>
      <View style={{ gap: 12 }}>
        <Text style={styles.muted}>
          {timeAgo(match.start_time)}, {duration(match.duration_s)}, match {match.match_id}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(`https://statlocker.gg/match/${match.match_id}`).catch(() => {})}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>View on Statlocker ↗</Text>
        </Pressable>
      </View>
      {[first, 1 - first].map((team) => {
        const won = match.winning_team === team;
        const players = match.players.filter((p) => p.team === team).sort((a, b) => b.net_worth - a.net_worth);
        const kills = players.reduce((n, p) => n + p.kills, 0);
        return (
          <View key={team} style={{ gap: 8 }}>
            <View style={styles.teamHeader}>
              <Text style={[styles.team, { color: won ? colors.win : colors.loss }]}>{won ? 'Winners' : 'Losers'}</Text>
              <Text style={styles.muted}>{kills} kills</Text>
            </View>
            {players.map((p) => (
              <PlayerCard key={p.player_slot} player={p} name={names[p.account_id]} assets={assets} highlight={viewer > 0 && p.account_id === viewer} />
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

function PlayerCard(props: { player: MatchPlayer; name?: string; assets: Assets; highlight: boolean }) {
  const { player: p, assets } = props;
  const hero = assets.heroes[p.hero_id];
  const isPrivate = !p.account_id;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isPrivate || props.highlight}
      onPress={() => router.push({ pathname: '/player/[id]', params: { id: String(p.account_id) } })}
      style={({ pressed }) => [styles.card, (props.highlight || pressed) && { backgroundColor: colors.raised }]}>
      <View style={styles.top}>
        <HeroIcon hero={hero} size={40} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.name, props.highlight && { color: colors.accent }]}>
            {isPrivate ? 'Private player' : (props.name ?? `Player ${p.account_id}`)}
          </Text>
          <Text style={styles.muted}>{hero?.name ?? `Hero ${p.hero_id}`}</Text>
        </View>
        {p.rank_badge !== null && <RankIcon badge={p.rank_badge} ranks={assets.ranks} />}
        <View style={styles.score}>
          <Text style={styles.kda}>{p.kills} / {p.deaths} / {p.assists}</Text>
          <Text style={styles.muted}>{compact(p.net_worth)} souls</Text>
        </View>
      </View>
      {p.combat && (
        <View style={styles.combat}>
          <Stat label="Damage" value={p.combat.heroDamage} />
          <Stat label="Objective" value={p.combat.objectiveDamage} />
          <Stat label="Healing" value={p.combat.healing} />
          <Stat label="Shields" value={p.combat.shields} />
        </View>
      )}
      <ItemRow items={finalBuild(p.items, assets.items)} />
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statValue}>{compact(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  link: { height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  linkText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  teamHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  team: { fontSize: 18, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Fixed width so the rank badges line up down the list.
  score: { minWidth: 92, alignItems: 'flex-end' },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  combat: { flexDirection: 'row' },
  statValue: { color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.muted, fontSize: 12 },
  kda: { color: colors.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
