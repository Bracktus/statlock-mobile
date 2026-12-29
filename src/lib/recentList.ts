export type Recent = { account_id: number; name: string; avatar: string | null; pinned?: boolean };

const MAX_UNPINNED = 10;

/** Pinned players first, in the order they were pinned. Only unpinned ones are capped. */
function arrange(list: Recent[]): Recent[] {
  return [...list.filter((r) => r.pinned), ...list.filter((r) => !r.pinned).slice(0, MAX_UNPINNED)];
}

/** Record a visit: a pinned player keeps their place, anyone else moves to the top of the recents. */
export function visit(list: Recent[], player: Omit<Recent, 'pinned'>): Recent[] {
  if (list.some((r) => r.account_id === player.account_id && r.pinned)) {
    return list.map((r) => (r.account_id === player.account_id ? { ...player, pinned: true } : r));
  }
  return arrange([player, ...list.filter((r) => r.account_id !== player.account_id)]);
}

export function setPinned(list: Recent[], accountId: number, pinned: boolean): Recent[] {
  const player = list.find((r) => r.account_id === accountId);
  if (!player) return list;
  const rest = list.filter((r) => r.account_id !== accountId);
  // Newly pinned goes last among the pins; newly unpinned goes first among the recents.
  return arrange(pinned ? [...rest, { ...player, pinned }] : [{ ...player, pinned }, ...rest]);
}
