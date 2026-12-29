import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Router, type Route } from './router';
import { MatchScreen } from './screens/Match';
import { NotFoundScreen } from './screens/NotFound';
import { PlayerScreen } from './screens/Player';
import { SearchScreen } from './screens/Search';
import './styles.css';

function render({ path, query }: Route) {
  const [, kind, id] = path.match(/^\/(player|match)\/(\d+)\/?$/) ?? [];
  if (kind === 'player') return <PlayerScreen accountId={Number(id)} />;
  if (kind === 'match') return <MatchScreen matchId={Number(id)} viewer={Number(query.get('player')) || 0} />;
  return path === '/' ? <SearchScreen /> : <NotFoundScreen />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router render={render} />
  </StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`));
}
