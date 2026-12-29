import AsyncStorage from '@react-native-async-storage/async-storage';

import { setPinned, visit, type Recent } from './recentList';

const KEY = 'recents:v1';

export async function getRecents(): Promise<Recent[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Recent[];
  } catch {
    return [];
  }
}

async function update(change: (list: Recent[]) => Recent[]): Promise<Recent[]> {
  const next = change(await getRecents());
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export const addRecent = (player: Omit<Recent, 'pinned'>) => update((list) => visit(list, player));

export const removeRecent = (accountId: number) => update((list) => list.filter((r) => r.account_id !== accountId));

export const pinRecent = (accountId: number, pinned: boolean) => update((list) => setPinned(list, accountId, pinned));
