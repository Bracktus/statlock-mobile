import { useSyncExternalStore } from 'react';

import { setPinned, visit, type Recent } from './recentList';

const KEY = 'recents:v1';
const listeners = new Set<() => void>();
let list: Recent[] = [];
list = read();

function read(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Recent[];
  } catch {
    return list; // unreadable or blocked
  }
}

function update(change: (list: Recent[]) => Recent[]) {
  list = change(read()); // re-read in case another tab changed it
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: keep it for this visit only.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    list = read();
    listener();
  };
  listeners.add(listener);
  addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    removeEventListener('storage', onStorage);
  };
}

export const useRecents = () => useSyncExternalStore(subscribe, () => list);

export const addRecent = (player: Omit<Recent, 'pinned'>) => update((l) => visit(l, player));

export const removeRecent = (accountId: number) => update((l) => l.filter((r) => r.account_id !== accountId));

export const pinRecent = (accountId: number, pinned: boolean) => update((l) => setPinned(l, accountId, pinned));
