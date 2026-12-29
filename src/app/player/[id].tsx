import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, HeroIcon, ItemRow, Loading, Message } from '@/components/ui';
import { getAssets, getHistory, getMatches, getProfiles, rankImage } from '@/lib/api';
import { duration, numeral, timeAgo } from '@/lib/format';
import { addRecent } from '@/lib/recents';
import { countsForStats, currentRank, finalBuild, isStreetBrawl, matchesMode, outcomeOf, summarize, type ModeFilter, type PlayerRank, type Summary } from '@/lib/stats';
import { colors } from '@/lib/theme';
import type { Assets, HistoryMatch, Purchase, SteamProfile } from '@/lib/types';

const PAGE = 20;
const MODES: { key: ModeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'ranked', label: 'Ranked' },
  { key: 'standard', label: 'Standard' },
  { key: 'brawl', label: 'Street Brawl' },
];

type Data = { profile: SteamProfile | null; history: HistoryMatch[]; assets: Assets };
/** Purchases per match ID; null means the match has no item data. */
type Builds = Record<number, Purchase[] | null>;

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Remount on a different player so no state carries over.
  return <Player key={id} accountId={Number(id)} />;
}

function Player({ accountId }: { accountId: number }) {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [mode, setMode] = useState<ModeFilter>('all');
  const [shown, setShown] = useState(PAGE);
  const [builds, setBuilds] = useState<Builds>({});
  const requested = useRef(new Set<number>());
  const filtered = useMemo(() => (data?.history ?? []).filter((m) => matchesMode(m, mode)), [data, mode]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [profiles, history, assets] = await Promise.all([
        getProfiles([accountId]).catch(() => []), // matches are still useful without a name
        getHistory(accountId),
        getAssets(),
      ]);
      const profile = profiles[0] ?? null;
      setData({ profile, history, assets });
      if (profile || history.length) {
        addRecent({
          account_id: accountId,
          name: profile?.personaname ?? `Player ${accountId}`,
          avatar: profile?.avatarmedium ?? null,
        }).catch(() => {});
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [accountId]);

  useEffect(() => {
    load();
  }, [load]);

  // Fetch builds a page at a time, in one request per page.
  useEffect(() => {
    const ids = filtered
      .slice(0, shown)
      .map((m) => m.match_id)
      .filter((m) => !requested.current.has(m));
    if (!ids.length) return;
    ids.forEach((m) => requested.current.add(m));
    getMatches(ids, accountId)
      .then((matches) => {
        const next: Builds = Object.fromEntries(ids.map((m) => [m, null]));
        for (const m of matches) next[m.match_id] = m.players.find((p) => p.account_id === accountId)?.items ?? null;
        setBuilds((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {
        ids.forEach((m) => requested.current.delete(m)); // retried on refresh or scroll
        setBuilds((prev) => ({ ...prev, ...Object.fromEntries(ids.map((m) => [m, null])) }));
      });
  }, [filtered, shown, accountId]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!data) return error ? <Message text={error} onRetry={load} /> : <Loading />;

  const { profile, history, assets } = data;
  const rank = currentRank(history, assets.seasonStarts);
  const counted = filtered.filter(countsForStats);
  const name = profile?.personaname ?? `Player ${accountId}`;
  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <FlatList
        data={filtered.slice(0, shown)}
        extraData={builds}
        keyExtractor={(m) => String(m.match_id)}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16, gap: 8, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
        onEndReached={() => setShown((n) => (n < filtered.length ? n + PAGE : n))}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.identity}>
              <Avatar uri={profile?.avatarfull} size={64} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.name}>{name}</Text>
                <Text style={styles.rank}>{rankLabel(rank, assets)}</Text>
                <Text style={styles.muted}>{history.length.toLocaleString()} matches</Text>
              </View>
              {rank.state === 'ranked' && (
                <Image
                  source={rankImage(rank.tier, rank.subrank)}
                  contentFit="contain"
                  style={[styles.rankBadge, rank.pastSeason && { opacity: 0.5 }]}
                />
              )}
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <View accessibilityRole="tablist" style={styles.tabs}>
              {MODES.map(({ key, label }) => (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === key }}
                  onPress={() => {
                    setMode(key);
                    setShown(PAGE);
                  }}
                  style={[styles.tab, mode === key && { backgroundColor: colors.accent }]}>
                  <Text style={[styles.tabText, mode === key && { color: colors.bg }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {counted.length > 0 && (
              <View style={styles.summaries}>
                <SummaryCard title={`Last ${Math.min(PAGE, counted.length)}`} summary={summarize(counted.slice(0, PAGE))} />
                {counted.length > PAGE && <SummaryCard title="All time" summary={summarize(counted)} />}
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<Message text={history.length ? "No matches in this mode." : "No matches recorded for this player."} />}
        renderItem={({ item }) => <MatchRow match={item} accountId={accountId} assets={assets} build={builds[item.match_id]} />}
      />
    </>
  );
}

function rankLabel(rank: PlayerRank, assets: Assets): string {
  if (rank.state === 'unranked') return 'Unranked';
  if (rank.state === 'placements') return 'In placement matches';
  const name = `${assets.ranks[rank.tier]?.name ?? `Rank ${rank.tier}`} ${numeral(rank.subrank)}`;
  return rank.pastSeason ? `${name}, past season` : name;
}

function SummaryCard({ title, summary: s }: { title: string; summary: Summary }) {
  return (
    <View style={styles.summary}>
      <Text style={styles.muted}>{title}</Text>
      <Text style={styles.big}>{s.winRate === null ? '–' : `${Math.round(s.winRate * 100)}% wins`}</Text>
      <Text style={styles.stat}>
        <Text style={{ color: colors.win }}>{s.wins}W</Text> <Text style={{ color: colors.loss }}>{s.losses}L</Text>
      </Text>
      <Text style={styles.stat}>
        {s.kills.toFixed(1)} / {s.deaths.toFixed(1)} / {s.assists.toFixed(1)}
      </Text>
      <Text style={styles.muted}>{s.kda === null ? '–' : s.kda.toFixed(2)} KDA</Text>
    </View>
  );
}

function MatchRow(props: { match: HistoryMatch; accountId: number; assets: Assets; build?: Purchase[] | null }) {
  const { match: m, assets, build } = props;
  const hero = assets.heroes[m.hero_id];
  const outcome = outcomeOf(m);
  const label = { win: 'Win', loss: 'Loss', unscored: 'Not scored' }[outcome];
  const color = { win: colors.win, loss: colors.loss, unscored: colors.muted }[outcome];
  const items = build ? finalBuild(build, assets.items) : [];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/match/[id]', params: { id: String(m.match_id), player: String(props.accountId) } })
      }
      style={({ pressed }) => [styles.match, pressed && { backgroundColor: colors.raised }]}>
      <View style={styles.matchTop}>
        <HeroIcon hero={hero} size={48} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.hero}>{hero?.name ?? `Hero ${m.hero_id}`}</Text>
          <Text numberOfLines={1} style={styles.muted}>
            {isStreetBrawl(m) ? 'Street Brawl, ' : ''}{countsForStats(m) ? '' : 'Custom, '}{timeAgo(m.start_time)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.kda}>{m.player_kills} / {m.player_deaths} / {m.player_assists}</Text>
          <Text style={styles.muted}>
            <Text style={{ color, fontWeight: '600' }}>{label}</Text> {duration(m.match_duration_s)}
          </Text>
        </View>
      </View>
      {build === undefined ? (
        <View style={styles.itemsPlaceholder} />
      ) : items.length ? (
        <ItemRow items={items} />
      ) : (
        <Text style={styles.muted}>No item data</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: 16, marginBottom: 8 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { color: colors.text, fontSize: 22, fontWeight: '700' },
  rank: { color: colors.accent, fontSize: 15, fontWeight: '600', marginVertical: 2 },
  rankBadge: { width: 80, height: 64 },
  muted: { color: colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  error: { color: colors.loss, fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { flexGrow: 1, height: 44, borderRadius: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  tabText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  summaries: { flexDirection: 'row', gap: 8 },
  summary: { flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 4 },
  big: { color: colors.text, fontSize: 22, fontWeight: '700' },
  stat: { color: colors.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  match: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 10 },
  matchTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: { color: colors.text, fontSize: 16, fontWeight: '600' },
  kda: { color: colors.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  itemsPlaceholder: { height: 26, borderRadius: 5, backgroundColor: colors.raised },
});
