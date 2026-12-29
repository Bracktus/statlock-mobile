import { createContext, use, useEffect, useLayoutEffect, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';

/**
 * A small stack router. Earlier screens stay mounted but hidden, so going back
 * returns to the same tab, results and scroll position without loading again.
 */

export type Route = { path: string; query: URLSearchParams };
type Entry = { key: number; index: number; url: string; scroll: number };
type Stack = { entries: Entry[]; index: number };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const NavContext = createContext<{ go: (to: string) => void; back: () => void } | null>(null);
const ScreenContext = createContext<{ active: boolean; home: boolean }>({ active: true, home: true });

let nextKey = 0;
const currentUrl = () => (location.pathname.slice(BASE.length) || '/') + location.search;
const historyIndex = () => Number(history.state?.index) || 0;
const newEntry = (index: number, url: string): Entry => ({ key: nextKey++, index, url, scroll: 0 });

export function Router({ render }: { render: (route: Route) => ReactNode }) {
  const [stack, setStack] = useState<Stack>(() => ({ entries: [newEntry(historyIndex(), currentUrl())], index: historyIndex() }));

  /** Shows the entry at `index`, remembering where the current one was scrolled to. */
  const show = (index: number, url: string, isNew: boolean) => {
    const top = scrollY;
    setStack((s) => {
      const saved = s.entries.map((e) => (e.index === s.index ? { ...e, scroll: top } : e));
      // A new page replaces everything ahead of it, as in the browser's own history.
      const kept = isNew ? saved.filter((e) => e.index < index) : saved;
      const known = kept.some((e) => e.index === index && e.url === url);
      return { index, entries: known ? kept : [...kept.filter((e) => e.index !== index), newEntry(index, url)] };
    });
  };

  useEffect(() => {
    history.scrollRestoration = 'manual';
    const onPop = () => show(historyIndex(), currentUrl(), false);
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const current = stack.entries.find((e) => e.index === stack.index);
  useLayoutEffect(() => {
    scrollTo(0, current?.scroll ?? 0);
  }, [current?.key]);

  const go = (to: string) => {
    const index = historyIndex() + 1;
    history.pushState({ index }, '', BASE + to);
    show(index, to, true);
  };
  const back = () => {
    if (historyIndex() > 0) return history.back();
    // Opened straight from a link: there is nothing behind it, so go to search.
    history.replaceState({ index: 0 }, '', `${BASE}/`);
    show(0, '/', true);
  };

  return (
    <NavContext value={{ go, back }}>
      {stack.entries.map((e) => {
        const url = new URL(e.url, location.origin);
        return (
          <div key={e.key} hidden={e !== current}>
            <ScreenContext value={{ active: e === current, home: url.pathname === '/' && e.index === 0 }}>
              {render({ path: url.pathname, query: url.searchParams })}
            </ScreenContext>
          </div>
        );
      })}
    </NavContext>
  );
}

export function useNav() {
  return use(NavContext)!;
}

/** False while this screen is hidden behind another one. */
export const useActive = () => use(ScreenContext).active;

/** Title bar, with a back button everywhere but the first search screen. */
export function Header({ title }: { title: string }) {
  const { active, home } = use(ScreenContext);
  const { back } = useNav();
  useEffect(() => {
    if (active) document.title = home ? title : `${title} · Deadlock Stats`;
  }, [active, home, title]);
  return (
    <header className="header">
      {!home && (
        <button className="back" aria-label="Back" onClick={back}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
        </button>
      )}
      <h1>{title}</h1>
    </header>
  );
}

/** A real link, so it can still be long-pressed, copied or opened in a new tab. */
export function Link({ to, ...props }: { to: string } & Omit<ComponentProps<'a'>, 'href' | 'onClick'>) {
  const { go } = useNav();
  const onClick = (e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to);
  };
  return <a href={BASE + to} onClick={onClick} {...props} />;
}
