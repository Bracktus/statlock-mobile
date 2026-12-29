import { useQuery } from '@tanstack/react-query';

import { HeroIcon, ItemRow, Loading, Message, RankIcon } from '../components/ui';
import { getMatch, getNames } from '../lib/api';
import { compact, dateTime, duration } from '../lib/format';
import { finalBuild } from '../lib/stats';
import type { Assets, Match, MatchPlayer } from '../lib/types';
import { Header, Link, useActive } from '../router';

/** `viewer` is the account ID of the player whose page we came from, or 0. */
export function MatchScreen({ matchId, viewer }: { matchId: number; viewer: number }) {
  const { data, error, refetch } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => getMatch(matchId),
    staleTime: Infinity, // finished matches don't change
    subscribed: useActive(),
  });
  return (
    <div className="wide">
      <Header title="Match" />
      <main>
        {data ? (
          <Scoreboard {...data} viewer={viewer} />
        ) : error ? (
          <Message text={error.message} onRetry={refetch} />
        ) : (
          <Loading />
        )}
      </main>
    </div>
  );
}

function Scoreboard({ match, assets, viewer }: { match: Match; assets: Assets; viewer: number }) {
  const ids = match.players.map((p) => p.account_id).filter(Boolean);
  const { data: names, isPending } = useQuery({
    queryKey: ['names', ids],
    queryFn: () => getNames(ids),
    subscribed: useActive(),
  });
  // Fall back to the ID only once we know there is no name, so it doesn't flash up first.
  const nameOf = ({ account_id: id }: MatchPlayer) => (id ? (names?.[id] ?? (isPending ? null : `Player ${id}`)) : 'Private player');
  // Put the player we came from on the first team shown.
  const first = match.players.find((p) => p.account_id === viewer)?.team ?? 0;
  return (
    <>
      <div>
        <p>{dateTime(match.start_time)}</p>
        <p className="muted">
          Lasted {duration(match.duration_s)}, match {match.match_id}
        </p>
      </div>
      <a className="external" href={`https://statlocker.gg/match/${match.match_id}`} target="_blank" rel="noreferrer">
        View on Statlocker ↗
      </a>
      <div className="teams">
        {[first, 1 - first].map((team) => {
          const won = match.winning_team === team;
          const players = match.players.filter((p) => p.team === team).sort((a, b) => b.net_worth - a.net_worth);
          const kills = players.reduce((n, p) => n + p.kills, 0);
          return (
            <section key={team} className="team">
              <div className="team-header">
                <h2 className={won ? 'win' : 'loss'}>{won ? 'Winners' : 'Losers'}</h2>
                <span className="muted">{kills} kills</span>
              </div>
              <ul className="cards">
                {players.map((p) => (
                  <li key={p.player_slot}>
                    <PlayerCard player={p} name={nameOf(p)} assets={assets} highlight={viewer > 0 && p.account_id === viewer} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

/** `name` is null while it is still loading. */
function PlayerCard(props: { player: MatchPlayer; name: string | null; assets: Assets; highlight: boolean }) {
  const { player: p, assets, highlight } = props;
  const hero = assets.heroes[p.hero_id];
  const isPrivate = !p.account_id;
  const content = (
    <>
      <span className="row">
        <HeroIcon hero={hero} size={40} />
        <span className="grow">
          <span className="name" title={props.name ?? undefined}>{props.name ?? <span className="name-placeholder" />}</span>
          <span className="muted ellipsis">{hero?.name ?? `Hero ${p.hero_id}`}</span>
        </span>
        {p.rank_badge !== null && <RankIcon badge={p.rank_badge} ranks={assets.ranks} />}
        <span className="score fixed">
          <span className="kda">
            {p.kills} / {p.deaths} / {p.assists}
          </span>
          <span className="muted">{compact(p.net_worth)} souls</span>
        </span>
      </span>
      {p.combat && (
        <span className="combat">
          <Stat label="Damage" value={p.combat.heroDamage} />
          <Stat label="Objective" value={p.combat.objectiveDamage} />
          <Stat label="Healing" value={p.combat.healing} />
          <Stat label="Shields" value={p.combat.shields} />
        </span>
      )}
      <ItemRow items={finalBuild(p.items, assets.items)} />
    </>
  );
  if (isPrivate || highlight) return <div className={highlight ? 'card highlight' : 'card'}>{content}</div>;
  return (
    <Link to={`/player/${p.account_id}`} className="card">
      {content}
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span>
      <b>{compact(value)}</b>
      <small>{label}</small>
    </span>
  );
}
