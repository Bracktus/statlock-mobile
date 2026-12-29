export type SteamProfile = {
  account_id: number;
  personaname: string;
  avatarfull: string;
  avatarmedium: string;
  matches_played_last_30d: number;
};

export type HistoryMatch = {
  match_id: number;
  hero_id: number;
  start_time: number;
  game_mode: number;
  match_mode: number;
  player_team: number;
  player_kills: number;
  player_deaths: number;
  player_assists: number;
  net_worth: number;
  match_duration_s: number;
  /** Winning team (0 or 1). */
  match_result: number;
  /** 0 not recorded (most older matches), 1 win, 2 loss, 3 penalized, 4 penalized party, 5 not scored. */
  player_match_outcome: number;
  /** Rank after a ranked match, tier * 10 + subrank. 0 or null when there is none. */
  ranked_display_badge?: number | null;
  /** Non-zero if this was a placement match. */
  ranked_calibration_match?: number | null;
};

export type Hero = {
  id: number;
  name: string;
  icon: string | null;
  /** Hex colour from the game. */
  color: string | null;
  /** Card art by match outcome. Unfinished heroes may have none. */
  portraits: { win: string; loss: string; unscored: string } | null;
};

export type ItemSlot = 'weapon' | 'vitality' | 'spirit';
export type Item = { id: number; name: string; icon: string | null; slot: ItemSlot; tier: number };

export type Assets = {
  heroes: Record<number, Hero>;
  items: Record<number, Item>;
  /** Rank names and badges by tier. */
  ranks: Record<number, { name: string; icon: string | null }>;
  /** Unix start times of the ranked seasons. */
  seasonStarts: number[];
};

/** One entry in a player's purchase log. Also contains ability points, which are not shop items. */
export type Purchase = { item_id: number; game_time_s: number; sold_time_s?: number | null };

export type CombatStats = {
  /** Damage to enemy heroes. */
  heroDamage: number;
  objectiveDamage: number;
  /** Self and teammates, not counting shields. */
  healing: number;
  shields: number;
};

export type MatchPlayer = {
  account_id: number;
  player_slot: number;
  hero_id: number;
  team: number;
  kills: number;
  deaths: number;
  assists: number;
  net_worth: number;
  /** Rank going into the match, tier * 10 + subrank. Only set in ranked matches. */
  rank_badge: number | null;
  items: Purchase[];
  /** Only loaded when fetching a whole match, and missing for some matches. */
  combat: CombatStats | null;
};

export type Match = {
  match_id: number;
  start_time: number;
  duration_s: number;
  winning_team: number;
  players: MatchPlayer[];
};
