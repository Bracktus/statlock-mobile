import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Avatar, HeroIcon, ItemRow, Loading, Message, Picture } from '../components/ui';
import { getAssets, getHistory, getMatches, getProfiles, rankImage } from '../lib/api';
import { duration, numeral, timeAgo } from '../lib/format';
import { addRecent } from '../lib/recents';
import { countsForStats, currentRank, finalBuild, isStreetBrawl, matchesMode, outcomeOf, summarize, type ModeFilter, type PlayerRank, type Summary } from '../lib/stats';
import type { Assets, HistoryMatch, Purchase, SteamProfile } from '../lib/types';
import { Header, Link } from '../router';

const PAGE = 20;
const MODES: { key: ModeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'ranked', label: 'Ranked' },
  { key: 'standard', label: 'Standard' },
  { key: 'brawl', label: 'Street Brawl' },
];

type Data = { profile: SteamProfile | null; history: HistoryMatch[]; assets: Assets };
/** Purchases per match ID; null means the match has no item data. */
type Builds = Record<number, Purchase[] | null>;

export function PlayerScreen({ accountId }: { accountId: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeFilter>('all');
  const [shown, setShown] = useState(PAGE);
  const [builds, setBuilds] = useState<Builds>({});
  const requested = useRef(new Set<number>());
  const filtered = useMemo(() => (data?.history ?? []).filter((m) => matchesMode(m, mode)), [data, mode]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [profiles, history, assets] = await Promise.all([
        getProfiles([accountId]).catch(() => []), // matches are still useful without a name
        getHistory(accountId),
        getAssets(),
      ]);
      const profile = profiles[0] ?? null;
      setData({ profile, history, assets });
      if (profile || history.length) {
        addRecent({
          account_id: accountId,
          name: profile?.personaname ?? `Player ${accountId}`,
          avatar: profile?.avatarmedium ?? null,
        });
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [accountId]);

  useEffect(() => {
    load();
  }, [load]);

  // Fetch builds a page at a time, in one request per page.
  useEffect(() => {
    const ids = filtered
      .slice(0, shown)
      .map((m) => m.match_id)
      .filter((m) => !requested.current.has(m));
    if (!ids.length) return;
    ids.forEach((m) => requested.current.add(m));
    getMatches(ids, accountId)
      .then((matches) => {
        const next: Builds = Object.fromEntries(ids.map((m) => [m, null]));
        for (const m of matches) next[m.match_id] = m.players.find((p) => p.account_id === accountId)?.items ?? null;
        setBuilds((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {
        ids.forEach((m) => requested.current.delete(m)); // retried when the list next changes
        setBuilds((prev) => ({ ...prev, ...Object.fromEntries(ids.map((m) => [m, null])) }));
      });
  }, [filtered, shown, accountId]);

  const name = data?.profile?.personaname ?? (data ? `Player ${accountId}` : 'Player');
  return (
    <>
      <Header title={name} />
      <main>
        {!data ? (
          error ? <Message text={error} onRetry={load} /> : <Loading />
        ) : (
          <>
            <Identity name={name} data={data} />
            <div className="tabs" role="group" aria-label="Game mode">
              {MODES.map(({ key, label }) => (
                <button
                  key={key}
                  aria-pressed={mode === key}
                  onClick={() => {
                    setMode(key);
                    setShown(PAGE);
                  }}>
                  {label}
                </button>
              ))}
            </div>
            <Summaries matches={filtered.filter(countsForStats)} />
            {filtered.length ? (
              <ul className="cards">
                {filtered.slice(0, shown).map((m) => (
                  <li key={m.match_id}>
                    <MatchRow match={m} accountId={accountId} assets={data.assets} build={builds[m.match_id]} />
                  </li>
                ))}
              </ul>
            ) : (
              <Message text={data.history.length ? 'No matches in this mode.' : 'No matches recorded for this player.'} />
            )}
            {shown < filtered.length && <LoadMore key={`${mode}${shown}`} onVisible={() => setShown((n) => n + PAGE)} />}
          </>
        )}
      </main>
    </>
  );
}

/** Asks for the next page shortly before the end of the list scrolls into view. */
function LoadMore({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(onVisible);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && latest.current(), { rootMargin: '800px' });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="load-more" />;
}

function Identity({ name, data: { profile, history, assets } }: { name: string; data: Data }) {
  const rank = currentRank(history, assets.seasonStarts);
  return (
    <div className="identity">
      <Avatar src={profile?.avatarfull} size={64} />
      <div className="grow">
        <h2 className="player-name">{name}</h2>
        <p className="player-rank">{rankLabel(rank, assets)}</p>
        <p className="muted">{history.length.toLocaleString()} matches</p>
      </div>
      {rank.state === 'ranked' && (
        <Picture src={rankImage(rank.tier, rank.subrank)} className={rank.pastSeason ? 'rank-badge past' : 'rank-badge'} />
      )}
    </div>
  );
}

function rankLabel(rank: PlayerRank, assets: Assets): string {
  if (rank.state === 'unranked') return 'Unranked';
  if (rank.state === 'placements') return 'In placement matches';
  const name = `${assets.ranks[rank.tier]?.name ?? `Rank ${rank.tier}`} ${numeral(rank.subrank)}`;
  return rank.pastSeason ? `${name}, past season` : name;
}

function Summaries({ matches }: { matches: HistoryMatch[] }) {
  if (!matches.length) return null;
  return (
    <div className="summaries">
      <SummaryCard title={`Last ${Math.min(PAGE, matches.length)}`} summary={summarize(matches.slice(0, PAGE))} />
      {matches.length > PAGE && <SummaryCard title="All time" summary={summarize(matches)} />}
    </div>
  );
}

function SummaryCard({ title, summary: s }: { title: string; summary: Summary }) {
  return (
    <div className="card summary">
      <p className="muted">{title}</p>
      <p className="big">{s.winRate === null ? '–' : `${Math.round(s.winRate * 100)}% wins`}</p>
      <p>
        <span className="win">{s.wins}W</span> <span className="loss">{s.losses}L</span>
      </p>
      <p>
        {s.kills.toFixed(1)} / {s.deaths.toFixed(1)} / {s.assists.toFixed(1)}
      </p>
      <p className="muted">{s.kda === null ? '–' : s.kda.toFixed(2)} KDA</p>
    </div>
  );
}

const OUTCOMES = { win: 'Win', loss: 'Loss', unscored: 'Not scored' };

function MatchRow(props: { match: HistoryMatch; accountId: number; assets: Assets; build?: Purchase[] | null }) {
  const { match: m, assets, build } = props;
  const hero = assets.heroes[m.hero_id];
  const outcome = outcomeOf(m);
  const items = build ? finalBuild(build, assets.items) : [];
  return (
    <Link to={`/match/${m.match_id}?player=${props.accountId}`} className="card match">
      <span className="row">
        <HeroIcon hero={hero} size={48} />
        <span className="grow">
          <span className="name">{hero?.name ?? `Hero ${m.hero_id}`}</span>
          <span className="muted ellipsis">
            {isStreetBrawl(m) ? 'Street Brawl, ' : ''}
            {countsForStats(m) ? '' : 'Custom, '}
            {timeAgo(m.start_time)}
          </span>
        </span>
        <span className="score">
          <span className="kda">
            {m.player_kills} / {m.player_deaths} / {m.player_assists}
          </span>
          <span className="muted">
            <b className={outcome}>{OUTCOMES[outcome]}</b> {duration(m.match_duration_s)}
          </span>
        </span>
      </span>
      {build === undefined ? (
        <span className="items-placeholder" />
      ) : items.length ? (
        <ItemRow items={items} />
      ) : (
        <span className="muted">No item data</span>
      )}
    </Link>
  );
}
