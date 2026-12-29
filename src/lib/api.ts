import ky, { isHTTPError } from 'ky';

import { parseUtc } from './stats';
import type { Assets, HistoryMatch, Match, MatchPlayer, SteamProfile } from './types';

const BASE = 'https://api.deadlock-api.com/v1';
const MAX_RETRY_WAIT_S = 5;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function messageFor(status: number): string {
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Wait a minute and try again.';
  if (status >= 500) return 'The Deadlock API is busy or down. Try again shortly.';
  return `The Deadlock API returned an error (${status}).`;
}

const api = ky.create({
  prefix: BASE,
  timeout: 30_000,
  retry: {
    // One retry for dropped connections and busy or failing servers. ky waits as long as Retry-After asks.
    limit: 1,
    maxRetryAfter: MAX_RETRY_WAIT_S * 1000,
    // maxRetryAfter alone would retry early, so give up when the API asks for longer.
    shouldRetry: ({ error }) =>
      isHTTPError(error) && Number(error.response.headers.get('retry-after')) > MAX_RETRY_WAIT_S ? false : undefined,
  },
});

async function get<T>(path: string, searchParams: Record<string, string | number | boolean> = {}): Promise<T> {
  try {
    return await api.get(path, { searchParams }).json<T>();
  } catch (e) {
    if (isHTTPError(e)) throw new ApiError(e.response.status, messageFor(e.response.status));
    throw new ApiError(0, 'Could not reach the Deadlock API. Check your connection.');
  }
}

async function emptyOn404<T>(request: Promise<T[]>): Promise<T[]> {
  try {
    return await request;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return [];
    throw e;
  }
}

export function searchPlayers(query: string): Promise<SteamProfile[]> {
  return emptyOn404(
    get<SteamProfile[]>('/players/steam-search', { search_query: query, limit: 25, min_matches_played_last_30d: 0 })
  );
}

export async function getProfiles(accountIds: number[]): Promise<SteamProfile[]> {
  if (!accountIds.length) return [];
  return emptyOn404(get<SteamProfile[]>('/players/steam', { account_ids: accountIds.join(',') }));
}

export async function getHistory(accountId: number): Promise<HistoryMatch[]> {
  const matches = await get<HistoryMatch[]>(`/players/${accountId}/match-history`);
  return matches.sort((a, b) => b.start_time - a.start_time);
}

type RawMatch = Omit<Match, 'players' | 'winning_team' | 'start_time'> & {
  start_time: string;
  winning_team: string;
  players: (Omit<MatchPlayer, 'team' | 'rank_badge' | 'combat'> & {
    team: string;
    player_rank_initial_display_rank?: number | null;
    final_stats?: {
      player_damage: number;
      boss_damage: number;
      player_healing: number;
      player_barriering?: number;
    } | null;
  })[];
};

/** This endpoint sends teams as "Team0" / "Team1"; match history uses 0 / 1. */
const teamNumber = (t: string) => Number(t.replace('Team', ''));

/** Pass `accountId` to get only that player's row in each match, without combat stats, which is much cheaper. */
export async function getMatches(matchIds: number[], accountId?: number): Promise<Match[]> {
  if (!matchIds.length) return [];
  const raw = await emptyOn404(
    get<RawMatch[]>('/matches/metadata', {
      match_ids: matchIds.join(','),
      match_mode: 'ranked,unranked,private_lobby,coop_bot,hero_labs',
      include_player_info: true,
      include_player_items: true,
      limit: matchIds.length,
      ...(accountId ? { account_ids: accountId, only_filtered_players: true } : { include_player_final_stats: true }),
    })
  );
  return raw.map((m) => ({
    match_id: m.match_id,
    duration_s: m.duration_s,
    start_time: parseUtc(m.start_time),
    winning_team: teamNumber(m.winning_team),
    players: m.players.map(({ final_stats: s, ...p }) => ({
      ...p,
      team: teamNumber(p.team),
      rank_badge: p.player_rank_initial_display_rank || null,
      items: p.items ?? [],
      combat: s
        ? {
            heroDamage: s.player_damage,
            objectiveDamage: s.boss_damage,
            healing: s.player_healing,
            shields: s.player_barriering ?? 0,
          }
        : null,
    })),
  }));
}

type RawHero = { id: number; name: string; images: Record<string, string | null> };
type RawItem = {
  id: number;
  name: string;
  item_slot_type: 'weapon' | 'vitality' | 'spirit';
  item_tier: number;
  image?: string | null;
  image_webp?: string | null;
  shop_image?: string | null;
  shop_image_webp?: string | null;
};

const ASSETS_KEY = 'assets:v3';
const ASSETS_TTL_MS = 24 * 3600 * 1000;
let assetsPromise: Promise<Assets> | null = null;

async function fetchAssets(): Promise<Assets> {
  const [heroes, items, ranks, seasons] = await Promise.all([
    get<RawHero[]>('/assets/heroes'),
    get<RawItem[]>('/assets/items/by-type/upgrade'),
    get<{ tier: number; name: string; images: Record<string, string | null> }[]>('/assets/ranks'),
    get<{ intervals: { start_timestamp: number }[] }[]>('/assets/ranked-seasons'),
  ]);
  const assets: Assets = {
    heroes: {},
    items: {},
    ranks: Object.fromEntries(ranks.map((r) => [r.tier, { name: r.name, icon: r.images.large_webp ?? r.images.large ?? null }])),
    seasonStarts: seasons.flatMap((s) => s.intervals.map((i) => i.start_timestamp)),
  };
  for (const h of heroes) {
    assets.heroes[h.id] = {
      id: h.id,
      name: h.name,
      icon: h.images.icon_image_small_webp ?? h.images.icon_image_small ?? h.images.icon_hero_card_webp ?? null,
    };
  }
  for (const i of items) {
    assets.items[i.id] = {
      id: i.id,
      name: i.name,
      // `image` is missing for some items and shared between others, so prefer the shop art.
      icon: i.shop_image_webp ?? i.shop_image ?? i.image_webp ?? i.image ?? null,
      slot: i.item_slot_type,
      tier: i.item_tier,
    };
  }
  return assets;
}

async function loadAssets(): Promise<Assets> {
  let stale: Assets | null = null;
  try {
    const cached = localStorage.getItem(ASSETS_KEY);
    if (cached) {
      const { at, assets } = JSON.parse(cached) as { at: number; assets: Assets };
      if (Date.now() - at < ASSETS_TTL_MS) return assets;
      stale = assets;
    }
  } catch {
    // Unreadable cache: refetch.
  }
  try {
    const assets = await fetchAssets();
    try {
      localStorage.setItem(ASSETS_KEY, JSON.stringify({ at: Date.now(), assets }));
    } catch {
      // Storage full or blocked: refetched next visit.
    }
    return assets;
  } catch (e) {
    if (stale) return stale;
    throw e;
  }
}

/** Badge image with the subrank numeral drawn on it. */
export const rankImage = (tier: number, subrank: number) => `${BASE}/assets/ranks/${tier}/${subrank}/image?format=webp`;

/** Hero, item and rank names and icons. Kept in memory, and on disk for a day. */
export function getAssets(): Promise<Assets> {
  assetsPromise ??= loadAssets().catch((e) => {
    assetsPromise = null;
    throw e;
  });
  return assetsPromise;
}
