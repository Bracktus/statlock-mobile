import assert from 'node:assert/strict';
import { test } from 'node:test';

import { setPinned, visit, type Recent } from '../src/lib/recentList.ts';

const player = (id: number) => ({ account_id: id, name: `p${id}`, avatar: null });
const ids = (list: Recent[]) => list.map((r) => r.account_id);
const visitAll = (list: Recent[], from: number, to: number) => {
  for (let i = from; i <= to; i++) list = visit(list, player(i));
  return list;
};

test('pinned players stay on top and never drop off', () => {
  let list = visitAll([], 1, 3);
  list = setPinned(list, 1, true);
  list = setPinned(list, 3, true);
  assert.deepEqual(ids(list), [1, 3, 2]);
  list = visitAll(list, 10, 25);
  assert.deepEqual(ids(list), [1, 3, 25, 24, 23, 22, 21, 20, 19, 18, 17, 16]);
});

test('visiting a pinned player keeps the pin and position but refreshes the name', () => {
  let list = setPinned(setPinned(visitAll([], 1, 2), 1, true), 2, true);
  list = visit(list, { ...player(2), name: 'renamed' });
  assert.deepEqual(ids(list), [1, 2]);
  assert.deepEqual(list[1], { account_id: 2, name: 'renamed', avatar: null, pinned: true });
});

test('unpinning moves a player to the top of the recents', () => {
  const list = setPinned(setPinned(setPinned(visitAll([], 1, 3), 1, true), 2, true), 1, false);
  assert.deepEqual(ids(list), [2, 1, 3]);
});
