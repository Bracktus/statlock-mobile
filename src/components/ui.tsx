import type { CSSProperties } from 'react';

import { numeral } from '../lib/format';
import type { Assets, Hero, Item } from '../lib/types';

/** An image that leaves its background showing, not a broken-image icon, when it can't load. */
export function Picture({ src, alt = '', className }: { src?: string | null; alt?: string; className?: string }) {
  if (!src) return null;
  return (
    <img
      key={src}
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
    />
  );
}

const sized = (size: number) => ({ '--size': `${size}px` }) as CSSProperties;

export function Avatar({ src, size }: { src?: string | null; size: number }) {
  return (
    <span className="tile" style={sized(size)}>
      <Picture src={src} />
    </span>
  );
}

export function HeroIcon({ hero, size }: { hero?: Hero; size: number }) {
  return (
    <span className="tile" style={sized(size)}>
      <Picture src={hero?.icon} />
    </span>
  );
}

/** Small tier badge with the subrank numeral under it, for a tier * 10 + subrank value. */
export function RankIcon({ badge, ranks }: { badge: number; ranks: Assets['ranks'] }) {
  const rank = ranks[Math.floor(badge / 10)];
  const sub = numeral(badge % 10);
  if (!rank) return null;
  return (
    <span className="rank-icon" role="img" aria-label={`${rank.name} ${sub}`} title={`${rank.name} ${sub}`}>
      <Picture src={rank.icon} />
      <span>{sub}</span>
    </span>
  );
}

export function ItemRow({ items }: { items: Item[] }) {
  return (
    <span className="items">
      {items.map((item) => (
        <span key={item.id} className={`item ${item.slot}`} title={item.name}>
          <Picture src={item.icon} alt={item.name} />
        </span>
      ))}
    </span>
  );
}

/** Stands in for an ItemRow while it loads. */
export function EmptySlots() {
  return (
    <span className="items" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="slot" />
      ))}
    </span>
  );
}

export function Loading() {
  return (
    <div className="center" role="status" aria-label="Loading">
      <div className="spinner" />
    </div>
  );
}

export function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="center">
      <p>{text}</p>
      {onRetry && (
        <button className="button" onClick={() => onRetry()}>
          Try again
        </button>
      )}
    </div>
  );
}
