import type { HistoryMatch, Item, Purchase } from './types.ts';

export type Outcome = 'win' | 'loss' | 'unscored';

export function outcomeOf(m: Pick<HistoryMatch, 'player_match_outcome' | 'match_result' | 'player_team'>): Outcome {
  switch (m.player_match_outcome) {
    case 1:
      return 'win';
    case 2:
    case 3:
    case 4:
      return 'loss';
    case 5:
      return 'unscored';
    default:
      // Not recorded: fall back to who won.
      return m.match_result === m.player_team ? 'win' : 'loss';
  }
}

export type PlayerRank =
  | { state: 'unranked' }
  | { state: 'placements' }
  | { state: 'ranked'; tier: number; subrank: number; pastSeason: boolean };

/**
 * Rank from the latest scored ranked match. Unscored matches carry no badge, and the API's own
 * rank endpoint reports "no rank" after one, so it is not used. `history` must be newest first.
 */
export function currentRank(history: HistoryMatch[], seasonStarts: number[], now = Date.now() / 1000): PlayerRank {
  const last = history.find((m) => m.match_mode === RANKED && outcomeOf(m) !== 'unscored');
  if (!last) return { state: 'unranked' };
  const seasonStart = Math.max(0, ...seasonStarts.filter((s) => s <= now));
  const pastSeason = last.start_time < seasonStart;
  const badge = last.ranked_display_badge ?? 0;
  if (badge) return { state: 'ranked', tier: Math.floor(badge / 10), subrank: badge % 10, pastSeason };
  return { state: last.ranked_calibration_match && !pastSeason ? 'placements' : 'unranked' };
}

export function kdaRatio(kills: number, deaths: number, assists: number): number {
  return (kills + assists) / Math.max(1, deaths);
}

// match_mode values
const UNRANKED = 1;
const PRIVATE_LOBBY = 2;
const COOP_BOT = 3;
const RANKED = 4;
// game_mode values
const NORMAL = 1;
const STREET_BRAWL = 4;

export type ModeFilter = 'all' | 'ranked' | 'standard' | 'brawl';

export function isStreetBrawl(m: Pick<HistoryMatch, 'game_mode'>): boolean {
  return m.game_mode === STREET_BRAWL;
}

/** Custom games and Hero Labs only show under "all". */
export function matchesMode(m: Pick<HistoryMatch, 'game_mode' | 'match_mode'>, filter: ModeFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'ranked':
      return m.game_mode === NORMAL && m.match_mode === RANKED;
    case 'standard':
      return m.game_mode === NORMAL && m.match_mode === UNRANKED;
    case 'brawl':
      return isStreetBrawl(m) && countsForStats(m);
  }
}

/** Private lobbies and bot matches are listed, but don't count towards stats. */
export function countsForStats(m: Pick<HistoryMatch, 'match_mode'>): boolean {
  return m.match_mode !== PRIVATE_LOBBY && m.match_mode !== COOP_BOT;
}

export type Summary = {
  wins: number;
  losses: number;
  winRate: number | null;
  kills: number;
  deaths: number;
  assists: number;
  kda: number | null;
};

/** Win/loss and per-match average K/D/A over the given matches. */
export function summarize(matches: HistoryMatch[]): Summary {
  let wins = 0, losses = 0, k = 0, d = 0, a = 0;
  for (const m of matches) {
    const o = outcomeOf(m);
    if (o === 'win') wins++;
    else if (o === 'loss') losses++;
    k += m.player_kills;
    d += m.player_deaths;
    a += m.player_assists;
  }
  const n = matches.length;
  const scored = wins + losses;
  return {
    wins,
    losses,
    winRate: scored ? wins / scored : null,
    kills: n ? k / n : 0,
    deaths: n ? d / n : 0,
    assists: n ? a / n : 0,
    kda: n ? kdaRatio(k, d, a) : null,
  };
}

/** Shop items still owned at the end of the match, in purchase order. */
export function finalBuild(purchases: Purchase[], items: Record<number, Item>): Item[] {
  const build: Item[] = [];
  const seen = new Set<number>();
  for (const p of [...purchases].sort((a, b) => a.game_time_s - b.game_time_s)) {
    const item = items[p.item_id];
    if (!item || p.sold_time_s || seen.has(item.id)) continue;
    seen.add(item.id);
    build.push(item);
  }
  return build;
}

/** "2026-12-27 17:29:34" (UTC) to Unix seconds. */
export function parseUtc(s: string): number {
  return Date.parse(`${s.replace(' ', 'T')}Z`) / 1000;
}

const STEAM64_BASE = 76561197960265728n;

/** Account ID from a SteamID3, SteamID64, [U:1:n] or /profiles/ URL; null if it is just a name. */
export function parseAccountId(input: string): number | null {
  const s = input.trim();
  const digits =
    s.match(/^\d+$/)?.[0] ??
    s.match(/^\[?U:1:(\d+)\]?$/i)?.[1] ??
    s.match(/steamcommunity\.com\/profiles\/(\d+)/i)?.[1];
  if (!digits) return null;
  let id = BigInt(digits);
  if (id >= STEAM64_BASE) id -= STEAM64_BASE;
  return id > 0n && id <= 0xffffffffn ? Number(id) : null;
}
