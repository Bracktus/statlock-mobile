import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useSwipeable, type SwipeEventData } from 'react-swipeable';

import { Avatar, EmptySlots, HeroIcon, ItemRow, Loading, Message, Picture } from '../components/ui';
import { getBuilds, getPlayer, rankImage, type Player } from '../lib/api';
import { duration, numeral, timeAgo } from '../lib/format';
import { addRecent } from '../lib/recents';
import { countsForStats, currentRank, finalBuild, isStreetBrawl, matchesMode, outcomeOf, summarize, type ModeFilter, type PlayerRank, type Summary } from '../lib/stats';
import type { Assets, HistoryMatch, Purchase } from '../lib/types';
import { Header, Link, useActive } from '../router';

const PAGE = 20;
/** Swipes starting this close to a side are left for the phone's own back gesture. */
const EDGE = 30;
const MODES: { key: ModeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'ranked', label: 'Ranked' },
  { key: 'standard', label: 'Standard' },
  { key: 'brawl', label: 'Street Brawl' },
];

export function PlayerScreen({ accountId }: { accountId: number }) {
  const { data, error, refetch } = useQuery({
    queryKey: ['player', accountId],
    queryFn: () => getPlayer(accountId),
    subscribed: useActive(),
  });

  useEffect(() => {
    if (data?.known) addRecent({ account_id: accountId, name: data.name, avatar: data.avatar });
  }, [accountId, data]);

  return (
    <>
      <Header title={data?.name ?? 'Player'} />
      <main>
        {data ? (
          <>
            <Identity player={data} />
            <Matches accountId={accountId} player={data} />
          </>
        ) : error ? (
          <Message text={error.message} onRetry={refetch} />
        ) : (
          <Loading />
        )}
      </main>
    </>
  );
}

function Matches({ accountId, player: { history, assets } }: { accountId: number; player: Player }) {
  const [mode, setMode] = useState<ModeFilter>('all');
  const [pages, setPages] = useState(1);
  const matches = useMemo(() => history.filter((m) => matchesMode(m, mode)), [history, mode]);
  const index = MODES.findIndex((m) => m.key === mode);
  const tabs = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useTabChange(index, tabs, content);

  const select = (next?: (typeof MODES)[number]) => {
    if (!next) return; // swiped past the first or last tab
    setMode(next.key);
    setPages(1);
  };
  const onSwipe = ({ dir, initial: [x], absX, absY }: SwipeEventData) => {
    if (x < EDGE || x > innerWidth - EDGE || absX < 50 || absX < absY * 2) return;
    select(MODES[dir === 'Left' ? index + 1 : index - 1]);
  };
  const swipe = useSwipeable({
    onSwipedLeft: onSwipe,
    onSwipedRight: onSwipe,
    // Not `touch-action: pan-y` in the CSS: with that, Chrome drops a quick tap made after a swipe.
    preventScrollOnSwipe: true,
  });

  return (
    <div className="matches" {...swipe}>
      <div ref={tabs} className="tabs" role="group" aria-label="Game mode">
        {MODES.map((m) => (
          <button key={m.key} aria-pressed={mode === m.key} onClick={() => select(m)}>
            {m.label}
          </button>
        ))}
      </div>
      <div ref={content} className="tab-content">
        <Summaries matches={matches.filter(countsForStats)} />
        {matches.length ? (
          <div className="cards">
            {Array.from({ length: Math.min(pages, Math.ceil(matches.length / PAGE)) }, (_, i) => (
              <MatchPage key={i} accountId={accountId} matches={matches.slice(i * PAGE, (i + 1) * PAGE)} assets={assets} />
            ))}
          </div>
        ) : (
          <Message text={history.length ? 'No matches in this mode.' : 'No matches recorded for this player.'} />
        )}
        {/* The key makes a new marker per page: an observer only fires when its marker enters view, not while it stays there. */}
        {pages * PAGE < matches.length && <LoadMore key={`${mode}${pages}`} onVisible={() => setPages((n) => n + 1)} />}
      </div>
    </div>
  );
}

/** After a tab change, goes back to the top of the list and slides it in from the side the new tab is on. */
function useTabChange(index: number, tabs: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>) {
  const previous = useRef(index);
  useLayoutEffect(() => {
    const from = Math.sign(index - previous.current);
    previous.current = index;
    if (!from) return;
    const bar = tabs.current!;
    // How far the start of the list has scrolled past where the tabs stick.
    const past = parseFloat(getComputedStyle(bar).top) - bar.parentElement!.getBoundingClientRect().top;
    if (past > 0) scrollBy(0, -past);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    content.current!.animate([{ transform: `translateX(${from * 40}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], {
      duration: 180,
      easing: 'ease-out',
    });
  }, [index, tabs, content]);
}

/** Twenty matches, with their item builds fetched in one request. */
function MatchPage({ accountId, matches, assets }: { accountId: number; matches: HistoryMatch[]; assets: Assets }) {
  const ids = matches.map((m) => m.match_id);
  const { data, isFetching } = useQuery({
    queryKey: ['builds', accountId, ids],
    queryFn: () => getBuilds(accountId, ids),
    staleTime: Infinity, // finished matches don't change
    placeholderData: keepPreviousData, // matches often overlap when the tab or the history changes
  });
  return (
    <ul className="cards">
      {matches.map((m) => (
        <li key={m.match_id}>
          <MatchRow match={m} accountId={accountId} assets={assets} build={data?.[m.match_id] ?? (isFetching ? undefined : null)} />
        </li>
      ))}
    </ul>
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

function Identity({ player: { name, largeAvatar, history, assets } }: { player: Player }) {
  const rank = currentRank(history, assets.seasonStarts);
  return (
    <div className="identity">
      <Avatar src={largeAvatar} size={64} />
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

/** `build` is undefined while loading and null when there is no item data. */
function MatchRow(props: { match: HistoryMatch; accountId: number; assets: Assets; build?: Purchase[] | null }) {
  const { match: m, assets, build } = props;
  const hero = assets.heroes[m.hero_id];
  const outcome = outcomeOf(m);
  const items = build ? finalBuild(build, assets.items) : [];
  return (
    <Link to={`/match/${m.match_id}?player=${props.accountId}`} className="card match" data-outcome={outcome}>
      {hero?.portraits ? <Picture src={hero.portraits[outcome]} className="portrait" /> : null}
      <span className="row">
        {hero?.portraits ? null : <HeroIcon hero={hero} size={48} />}
        <span className="grow">
          <span className="name">{hero?.name ?? `Hero ${m.hero_id}`}</span>
          <span className="muted ellipsis">
            {isStreetBrawl(m) ? 'Brawl, ' : ''}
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
        <EmptySlots />
      ) : items.length ? (
        <ItemRow items={items} />
      ) : (
        <span className="muted no-items">No item data</span>
      )}
    </Link>
  );
}
