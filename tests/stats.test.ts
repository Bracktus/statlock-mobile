import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countsForStats, currentRank, finalBuild, kdaRatio, matchesMode, outcomeOf, parseAccountId, parseUtc, summarize } from '../src/lib/stats.ts';
import type { HistoryMatch, Item } from '../src/lib/types.ts';

const match = (o: Partial<HistoryMatch>): HistoryMatch => ({
  match_id: 1, hero_id: 1, start_time: 0, game_mode: 1, match_mode: 1, player_team: 0, player_kills: 0, player_deaths: 0,
  player_assists: 0, net_worth: 0, match_duration_s: 0, match_result: 0, player_match_outcome: 1, ...o,
});

test('outcome uses the scored result, then falls back to the winning team', () => {
  assert.equal(outcomeOf(match({ player_match_outcome: 1, match_result: 1 })), 'win');
  assert.equal(outcomeOf(match({ player_match_outcome: 2 })), 'loss');
  assert.equal(outcomeOf(match({ player_match_outcome: 5 })), 'unscored');
  assert.equal(outcomeOf(match({ player_match_outcome: 0, player_team: 1, match_result: 1 })), 'win');
  assert.equal(outcomeOf(match({ player_match_outcome: 0, player_team: 1, match_result: 0 })), 'loss');
});

test('summary averages KDA and leaves unscored matches out of win rate', () => {
  const s = summarize([
    match({ player_kills: 10, player_deaths: 2, player_assists: 4 }),
    match({ player_kills: 0, player_deaths: 4, player_assists: 2, player_match_outcome: 2 }),
    match({ player_match_outcome: 5 }),
  ]);
  assert.deepEqual([s.wins, s.losses, s.winRate], [1, 1, 0.5]);
  assert.equal(s.kda, 16 / 6);
  assert.equal(summarize([]).winRate, null);
  assert.equal(kdaRatio(5, 0, 5), 10);
});

test('final build drops sold items and abilities', () => {
  const item = (id: number): Item => ({ id, name: `i${id}`, icon: null, slot: 'weapon', tier: 1 });
  const build = finalBuild(
    [
      { item_id: 3, game_time_s: 300, sold_time_s: 0 },
      { item_id: 1, game_time_s: 100, sold_time_s: 200 },
      { item_id: 2, game_time_s: 150, sold_time_s: 0 },
      { item_id: 99, game_time_s: 10, sold_time_s: 0 },
    ],
    { 1: item(1), 2: item(2), 3: item(3) }
  );
  assert.deepEqual(build.map((i) => i.id), [2, 3]);
});

test('account IDs parse from every Steam format', () => {
  for (const s of ['12345', ' 76561197960278073 ', '[U:1:12345]', 'https://steamcommunity.com/profiles/76561197960278073/'])
    assert.equal(parseAccountId(s), 12345);
  for (const s of ['bob', 'https://steamcommunity.com/id/bob', '0', '']) assert.equal(parseAccountId(s), null);
});

test('match times are read as UTC and custom games are not counted', () => {
  assert.equal(parseUtc('2026-12-27 17:29:34'), 1798392574);
  assert.deepEqual([1, 2, 3, 4, 7].filter((match_mode) => countsForStats({ match_mode })), [1, 4, 7]);
});

test('mode filter separates ranked, standard and street brawl', () => {
  const modes = (game_mode: number, match_mode: number) =>
    (['all', 'ranked', 'standard', 'brawl'] as const).filter((f) => matchesMode({ game_mode, match_mode }, f));
  assert.deepEqual(modes(1, 4), ['all', 'ranked']);
  assert.deepEqual(modes(1, 1), ['all', 'standard']);
  assert.deepEqual(modes(4, 1), ['all', 'brawl']);
  assert.deepEqual(modes(1, 2), ['all']); // private lobby
  assert.deepEqual(modes(1, 7), ['all']); // Hero Labs
});

test('rank comes from the latest scored ranked match', () => {
  const ranked = (o: Partial<HistoryMatch>) => match({ match_mode: 4, start_time: 200, ...o });
  const rank = (h: HistoryMatch[]) => currentRank(h, [50, 100, 900], 500);
  const eternus6 = { state: 'ranked', tier: 11, subrank: 6, pastSeason: false };
  // Newest first: a standard match and an unscored ranked match are both skipped.
  assert.deepEqual(
    rank([match({}), ranked({ player_match_outcome: 5, ranked_display_badge: null }), ranked({ ranked_display_badge: 116 })]),
    eternus6
  );
  assert.deepEqual(rank([ranked({ ranked_display_badge: 116, start_time: 60 })]), { ...eternus6, pastSeason: true });
  assert.deepEqual(rank([ranked({ ranked_display_badge: 0, ranked_calibration_match: 2 })]), { state: 'placements' });
  assert.deepEqual(rank([match({})]), { state: 'unranked' });
});
