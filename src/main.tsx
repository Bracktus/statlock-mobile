import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { getAssets } from './lib/api';
import { Router, type Route } from './router';
import { MatchScreen } from './screens/Match';
import { NotFoundScreen } from './screens/NotFound';
import { PlayerScreen } from './screens/Player';
import { SearchScreen } from './screens/Search';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Older data is fetched again on returning to the app or the screen. The browser itself
      // reuses match history for up to 6 minutes, so asking sooner would change nothing.
      staleTime: 6 * 60_000,
      gcTime: Infinity, // hidden screens still need their data
      retry: false, // ky does the retrying
      networkMode: 'always', // fail with a message when offline, don't wait forever
    },
  },
});

// Have hero and item data ready before the first player is opened. If this fails, that page tries again.
getAssets().catch(() => {});

function render({ path, query }: Route) {
  const [, kind, id] = path.match(/^\/(player|match)\/(\d+)\/?$/) ?? [];
  if (kind === 'player') return <PlayerScreen accountId={Number(id)} />;
  if (kind === 'match') return <MatchScreen matchId={Number(id)} viewer={Number(query.get('player')) || 0} />;
  return path === '/' ? <SearchScreen /> : <NotFoundScreen />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Router render={render} />
    </QueryClientProvider>
  </StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`));
}
