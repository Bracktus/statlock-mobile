export function timeAgo(unixSeconds: number, now = Date.now()): string {
  const s = Math.max(0, now / 1000 - unixSeconds);
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(unixSeconds * 1000).toLocaleDateString();
}

const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/** Subrank as shown in game, 1 to 6 as I to VI. */
export const numeral = (subrank: number) => NUMERALS[subrank] ?? String(subrank);

export function duration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

/** 48015 as "48.0k". */
export function compact(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}
