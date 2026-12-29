import { useCallback, useEffect, useState } from 'react';

import { HeroIcon, ItemRow, Loading, Message, RankIcon } from '../components/ui';
import { getAssets, getMatches, getProfiles } from '../lib/api';
import { compact, duration, timeAgo } from '../lib/format';
import { finalBuild } from '../lib/stats';
import type { Assets, Match, MatchPlayer } from '../lib/types';
import { Header, Link } from '../router';

type Data = { match: Match | null; names: Record<number, string>; assets: Assets };

/** `viewer` is the account ID of the player whose page we came from, or 0. */
export function MatchScreen({ matchId, viewer }: { matchId: number; viewer: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [[match], assets] = await Promise.all([getMatches([matchId]), getAssets()]);
      const ids = match?.players.map((p) => p.account_id).filter(Boolean) ?? [];
      const profiles = await getProfiles(ids).catch(() => []);
      setData({
        match: match ?? null,
        assets,
        names: Object.fromEntries(profiles.map((p) => [p.account_id, p.personaname])),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [matchId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <Header title="Match" />
      <main>
        {error ? (
          <Message text={error} onRetry={load} />
        ) : !data ? (
          <Loading />
        ) : !data.match ? (
          <Message text="Details for this match aren't available yet." onRetry={load} />
        ) : (
          <Scoreboard match={data.match} names={data.names} assets={data.assets} viewer={viewer} />
        )}
      </main>
    </>
  );
}

function Scoreboard({ match, names, assets, viewer }: { match: Match; names: Record<number, string>; assets: Assets; viewer: number }) {
  // Put the player we came from on the first team shown.
  const first = match.players.find((p) => p.account_id === viewer)?.team ?? 0;
  return (
    <>
      <p className="muted">
        {timeAgo(match.start_time)}, {duration(match.duration_s)}, match {match.match_id}
      </p>
      <a className="external" href={`https://statlocker.gg/match/${match.match_id}`} target="_blank" rel="noreferrer">
        View on Statlocker ↗
      </a>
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
                  <PlayerCard player={p} name={names[p.account_id]} assets={assets} highlight={viewer > 0 && p.account_id === viewer} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function PlayerCard(props: { player: MatchPlayer; name?: string; assets: Assets; highlight: boolean }) {
  const { player: p, assets, highlight } = props;
  const hero = assets.heroes[p.hero_id];
  const isPrivate = !p.account_id;
  const content = (
    <>
      <span className="row">
        <HeroIcon hero={hero} size={40} />
        <span className="grow">
          <span className="name">{isPrivate ? 'Private player' : (props.name ?? `Player ${p.account_id}`)}</span>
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
