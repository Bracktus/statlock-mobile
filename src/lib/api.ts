import ky, { isHTTPError } from 'ky';

import { parseUtc } from './stats';
import type { Assets, HistoryMatch, Match, MatchPlayer, Purchase, SteamProfile } from './types';

const BASE = 'https://api.deadlock-api.com/v1';
const MAX_RETRY_WAIT_S = 5;

/** The text shown on screen when a request fails. */
function messageFor(error: Error): string {
  if (!isHTTPError(error)) return 'Could not reach the Deadlock API. Check your connection.';
  const { status } = error.response;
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
  hooks: {
    beforeError: [({ error }) => Object.assign(error, { message: messageFor(error) })],
  },
});

const get = <T>(path: string, searchParams: Record<string, string | number | boolean> = {}) =>
  api.get(path, { searchParams }).json<T>();

async function emptyOn404<T>(request: Promise<T[]>): Promise<T[]> {
  try {
    return await request;
  } catch (e) {
    if (isHTTPError(e) && e.response.status === 404) return [];
    throw e;
  }
}

export function searchPlayers(query: string): Promise<SteamProfile[]> {
  return emptyOn404(
    get<SteamProfile[]>('/players/steam-search', { search_query: query, limit: 25, min_matches_played_last_30d: 0 })
  );
}

async function getProfiles(accountIds: number[]): Promise<SteamProfile[]> {
  if (!accountIds.length) return [];
  return emptyOn404(get<SteamProfile[]>('/players/steam', { account_ids: accountIds.join(',') }));
}

/** Everything the player page needs except item builds. Matches are newest first. */
export async function getPlayer(accountId: number) {
  const [profiles, history, assets] = await Promise.all([
    getProfiles([accountId]).catch(() => null), // matches are still useful without a name
    get<HistoryMatch[]>(`/players/${accountId}/match-history`),
    getAssets(),
  ]);
  const profile = profiles?.[0];
  return {
    /** False if they don't seem to exist, or the name lookup failed and could overwrite a saved name. */
    known: !!profile || (!!profiles && history.length > 0),
    name: profile?.personaname ?? `Player ${accountId}`,
    avatar: profile?.avatarmedium ?? null,
    largeAvatar: profile?.avatarfull ?? null,
    history: history.sort((a, b) => b.start_time - a.start_time),
    assets,
  };
}
export type Player = Awaited<ReturnType<typeof getPlayer>>;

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

const getMetadata = (matchIds: number[], options: Record<string, string | number | boolean>) =>
  emptyOn404(
    get<RawMatch[]>('/matches/metadata', {
      match_ids: matchIds.join(','),
      match_mode: 'ranked,unranked,private_lobby,coop_bot,hero_labs',
      include_player_info: true,
      include_player_items: true,
      limit: matchIds.length,
      ...options,
    })
  );

/** One player's purchases by match ID. Matches without item data are left out. */
export async function getBuilds(accountId: number, matchIds: number[]): Promise<Record<number, Purchase[]>> {
  // Asking for just this player's rows is much cheaper than whole matches.
  const matches = await getMetadata(matchIds, { account_ids: accountId, only_filtered_players: true });
  const builds: Record<number, Purchase[]> = {};
  for (const m of matches) {
    const items = m.players.find((p) => p.account_id === accountId)?.items;
    if (items) builds[m.match_id] = items;
  }
  return builds;
}

/** A whole match. Player names come separately, from getNames, because they can be slow. */
export async function getMatch(matchId: number) {
  const [[raw], assets] = await Promise.all([getMetadata([matchId], { include_player_final_stats: true }), getAssets()]);
  if (!raw) throw new Error("Details for this match aren't available yet.");
  return { match: parseMatch(raw), assets };
}

/** Steam names by account ID. */
export async function getNames(accountIds: number[]): Promise<Record<number, string>> {
  const profiles = await getProfiles(accountIds);
  return Object.fromEntries(profiles.map((p) => [p.account_id, p.personaname]));
}

function parseMatch(m: RawMatch): Match {
  return {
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
  };
}

type RawHero = { id: number; name: string; images: Record<string, string | null>; colors?: { style_hex?: string } | null };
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

const ASSETS_KEY = 'assets:v4';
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
    const card = h.images.icon_hero_card_webp;
    assets.heroes[h.id] = {
      id: h.id,
      name: h.name,
      icon: h.images.icon_image_small_webp ?? h.images.icon_image_small ?? h.images.icon_hero_card_webp ?? null,
      color: h.colors?.style_hex || null,
      portraits: card
        ? { unscored: card, win: h.images.hero_card_gloat_webp ?? card, loss: h.images.hero_card_critical_webp ?? card }
        : null,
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
