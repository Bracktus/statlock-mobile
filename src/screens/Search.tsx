import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Avatar, Loading, Message } from '../components/ui';
import { searchPlayers } from '../lib/api';
import type { Recent } from '../lib/recentList';
import { pinRecent, removeRecent, useRecents } from '../lib/recents';
import { parseAccountId } from '../lib/stats';
import type { SteamProfile } from '../lib/types';
import { Header, Link, useActive, useNav } from '../router';

export function SearchScreen() {
  const { go } = useNav();
  const active = useActive();
  const [text, setText] = useState('');
  const [query, setQuery] = useState(''); // what was last searched for, or empty to show recents
  const { data, error, refetch } = useQuery({
    queryKey: ['search', query],
    queryFn: () => searchPlayers(query),
    enabled: !!query,
    subscribed: active,
  });
  const recents = useRecents();
  const input = useRef<HTMLInputElement>(null);

  // With a real keyboard, start ready to type, and let "/" jump back to the search box.
  useEffect(() => {
    if (!active || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    input.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target === input.current) return;
      e.preventDefault();
      input.current?.select();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [active]);

  const onChange = (value: string) => {
    setText(value);
    if (!value) setQuery('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    input.current?.blur(); // put the phone keyboard away
    const accountId = parseAccountId(value);
    if (accountId) return go(`/player/${accountId}`);
    if (value === query) refetch();
    setQuery(value);
  };

  return (
    <>
      <Header title="Deadlock Stats" />
      <main>
        <form className="search" role="search" onSubmit={submit}>
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            value={text}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Steam name, ID or link"
            aria-label="Steam name, ID or profile link"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
          <button className="button">Search</button>
        </form>

        {query ? (
          data ? (
            <Results players={data} />
          ) : error ? (
            <Message text={error.message} onRetry={refetch} />
          ) : (
            <Loading />
          )
        ) : recents.length ? (
          <>
            <RecentList title="Pinned" players={recents.filter((r) => r.pinned)} />
            <RecentList title="Recent players" players={recents.filter((r) => !r.pinned)} />
          </>
        ) : (
          <Message text="Search for a player to see their matches." />
        )}
      </main>
    </>
  );
}

function Results({ players }: { players: SteamProfile[] }) {
  if (!players.length) return <Message text="No players found. Try their Steam ID instead." />;
  return (
    <ul>
      {players.map((p) => (
        <li key={p.account_id} className="player-row">
          <PlayerLink id={p.account_id} name={p.personaname} avatar={p.avatarmedium} detail={`${p.matches_played_last_30d} matches in the last 30 days`} />
        </li>
      ))}
    </ul>
  );
}

function RecentList({ title, players }: { title: string; players: Recent[] }) {
  if (!players.length) return null;
  return (
    <section>
      <h2 className="heading">{title}</h2>
      <ul>
        {players.map((r) => (
          <li key={r.account_id} className="player-row">
            <PlayerLink id={r.account_id} name={r.name} avatar={r.avatar} />
            <button
              className={r.pinned ? 'pin pinned' : 'pin'}
              aria-label={`${r.pinned ? 'Unpin' : 'Pin'} ${r.name}`}
              onClick={() => pinRecent(r.account_id, !r.pinned)}>
              {r.pinned ? 'Unpin' : 'Pin'}
            </button>
            {/* Unpin first to remove, so a pinned player can't be lost to a stray tap. */}
            {!r.pinned && (
              <button className="remove" aria-label={`Remove ${r.name}`} onClick={() => removeRecent(r.account_id)}>
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlayerLink(props: { id: number; name: string; avatar: string | null; detail?: string }) {
  return (
    <Link to={`/player/${props.id}`} className="player-link">
      <Avatar src={props.avatar} size={44} />
      <span className="grow">
        <span className="name" title={props.name}>{props.name}</span>
        {props.detail && <span className="muted">{props.detail}</span>}
      </span>
    </Link>
  );
}
