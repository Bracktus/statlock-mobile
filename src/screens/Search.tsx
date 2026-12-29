import { useRef, useState, type FormEvent } from 'react';

import { Avatar, Loading, Message } from '../components/ui';
import { searchPlayers } from '../lib/api';
import type { Recent } from '../lib/recentList';
import { pinRecent, removeRecent, useRecents } from '../lib/recents';
import { parseAccountId } from '../lib/stats';
import type { SteamProfile } from '../lib/types';
import { Header, Link, useNav } from '../router';

type Search =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'done'; results: SteamProfile[] };

export function SearchScreen() {
  const { go } = useNav();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<Search>({ state: 'idle' });
  const recents = useRecents();
  const requestId = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const onChange = (text: string) => {
    setQuery(text);
    if (!text) {
      requestId.current++; // drop any search still in flight
      setSearch({ state: 'idle' });
    }
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = query.trim();
    if (!text) return;
    input.current?.blur(); // put the phone keyboard away
    const accountId = parseAccountId(text);
    if (accountId) return go(`/player/${accountId}`);
    const id = ++requestId.current;
    setSearch({ state: 'loading' });
    try {
      const results = await searchPlayers(text);
      if (id === requestId.current) setSearch({ state: 'done', results });
    } catch (err) {
      if (id === requestId.current) setSearch({ state: 'error', message: (err as Error).message });
    }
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
            value={query}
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

        {search.state === 'loading' && <Loading />}
        {search.state === 'error' && <Message text={search.message} onRetry={submit} />}
        {search.state === 'done' &&
          (search.results.length ? (
            <ul>
              {search.results.map((p) => (
                <li key={p.account_id} className="player-row">
                  <PlayerLink id={p.account_id} name={p.personaname} avatar={p.avatarmedium} detail={`${p.matches_played_last_30d} matches in the last 30 days`} />
                </li>
              ))}
            </ul>
          ) : (
            <Message text="No players found. Try their Steam ID instead." />
          ))}
        {search.state === 'idle' &&
          (recents.length ? (
            <>
              <RecentList title="Pinned" players={recents.filter((r) => r.pinned)} />
              <RecentList title="Recent players" players={recents.filter((r) => !r.pinned)} />
            </>
          ) : (
            <Message text="Search for a player to see their matches." />
          ))}
      </main>
    </>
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
        <span className="name">{props.name}</span>
        {props.detail && <span className="muted">{props.detail}</span>}
      </span>
    </Link>
  );
}
