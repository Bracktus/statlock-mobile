import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Loading, Message } from '@/components/ui';
import { searchPlayers } from '@/lib/api';
import type { Recent } from '@/lib/recentList';
import { getRecents, pinRecent, removeRecent } from '@/lib/recents';
import { parseAccountId } from '@/lib/stats';
import { colors } from '@/lib/theme';
import type { SteamProfile } from '@/lib/types';

type Search =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'done'; results: SteamProfile[] };

const openPlayer = (id: number) => router.push({ pathname: '/player/[id]', params: { id: String(id) } });

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<Search>({ state: 'idle' });
  const [recents, setRecents] = useState<Recent[]>([]);
  const requestId = useRef(0);

  useFocusEffect(
    useCallback(() => {
      getRecents().then(setRecents);
    }, [])
  );

  const onChange = (text: string) => {
    setQuery(text);
    if (!text) {
      requestId.current++; // drop any search still in flight
      setSearch({ state: 'idle' });
    }
  };

  const submit = async () => {
    const text = query.trim();
    if (!text) return;
    const accountId = parseAccountId(text);
    if (accountId) return openPlayer(accountId);
    const id = ++requestId.current;
    setSearch({ state: 'loading' });
    try {
      const results = await searchPlayers(text);
      if (id === requestId.current) setSearch({ state: 'done', results });
    } catch (e) {
      if (id === requestId.current) setSearch({ state: 'error', message: (e as Error).message });
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={onChange}
          onSubmitEditing={submit}
          placeholder="Steam name, ID or profile link"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.input}
        />
        <Pressable accessibilityRole="button" onPress={submit} style={styles.button}>
          <Text style={styles.buttonText}>Search</Text>
        </Pressable>
      </View>

      {search.state === 'loading' && <Loading />}
      {search.state === 'error' && <Message text={search.message} onRetry={submit} />}
      {search.state === 'done' && (
        <FlatList
          data={search.results}
          keyExtractor={(p) => String(p.account_id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 16, flexGrow: 1 }}
          ListEmptyComponent={<Message text="No players found. Try their Steam ID instead." />}
          renderItem={({ item }) => (
            <PlayerRow
              name={item.personaname}
              avatar={item.avatarmedium}
              detail={`${item.matches_played_last_30d} matches in the last 30 days`}
              onPress={() => openPlayer(item.account_id)}
            />
          )}
        />
      )}
      {search.state === 'idle' &&
        (recents.length ? (
          <SectionList
            sections={[
              { title: 'Pinned', data: recents.filter((r) => r.pinned) },
              { title: 'Recent players', data: recents.filter((r) => !r.pinned) },
            ].filter((s) => s.data.length)}
            stickySectionHeadersEnabled={false}
            keyExtractor={(r) => String(r.account_id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            renderSectionHeader={({ section }) => <Text style={styles.heading}>{section.title}</Text>}
            renderItem={({ item }) => (
              <PlayerRow
                name={item.name}
                avatar={item.avatar}
                onPress={() => openPlayer(item.account_id)}
                pinned={!!item.pinned}
                onTogglePin={() => pinRecent(item.account_id, !item.pinned).then(setRecents)}
                // Unpin first to remove, so a pinned player can't be lost to a stray tap.
                onRemove={item.pinned ? undefined : () => removeRecent(item.account_id).then(setRecents)}
              />
            )}
          />
        ) : (
          <Message text="Search for a player to see their matches." />
        ))}
    </View>
  );
}

function PlayerRow(props: {
  name: string;
  avatar: string | null;
  detail?: string;
  onPress: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
  onRemove?: () => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={props.onPress}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.6 }]}>
        <Avatar uri={props.avatar} size={44} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.name}>{props.name}</Text>
          {props.detail && <Text style={styles.detail}>{props.detail}</Text>}
        </View>
      </Pressable>
      {props.onTogglePin && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${props.pinned ? 'Unpin' : 'Pin'} ${props.name}`}
          onPress={props.onTogglePin}
          style={styles.pin}>
          <Text style={[styles.pinText, props.pinned && { color: colors.accent }]}>{props.pinned ? 'Unpin' : 'Pin'}</Text>
        </Pressable>
      )}
      {props.onRemove && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${props.name}`} onPress={props.onRemove} style={styles.remove}>
          <Text style={styles.removeText}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16 },
  searchRow: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  input: { flex: 1, minWidth: 0, height: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16, color: colors.text, backgroundColor: colors.raised },
  button: { height: 48, borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: colors.accent },
  buttonText: { color: colors.bg, fontSize: 16, fontWeight: '600' },
  heading: { color: colors.muted, fontSize: 14, marginTop: 12, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  detail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  pin: { minWidth: 44, height: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  pinText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: colors.muted, fontSize: 24 },
});
