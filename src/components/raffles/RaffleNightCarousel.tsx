// "Pick a night" carousel (Timeline look): one open event per card, flyer,
// name, Enter button. No dates. Scroll-snap = native swipe.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RaffleNight } from '@/lib/raffleBoard';
import { shuffleForPageLoad } from '@/lib/shuffleOnce';

const initials = (title: string): string => {
  const w = title.split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? (w[w.length - 1][0] ?? '') : '')).toUpperCase() || '?';
};

const Tick = ({ size }: { size: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

type Props = {
  nights: RaffleNight[];
  joined: boolean;
  onEnter: (n: RaffleNight) => void;
  /** Tap on an entered card's button: a small confetti burst from (x, y) in viewport px. */
  onBurst?: (x: number, y: number) => void;
};

const Flyer = ({ title, url }: { title: string; url?: string }) => {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <div className="rd-flyer rd-flyer-tile" aria-hidden="true">{initials(title)}</div>;
  return <img className="rd-flyer" src={url} alt="" loading="lazy" onError={() => setFailed(true)} />;
};

export const RaffleNightCarousel = ({ nights, joined, onEnter, onBurst }: Props) => {
  // Random order per page load, stable while browsing (see shuffleOnce.ts).
  const items = useMemo(() => shuffleForPageLoad(nights, (n) => n.occurrenceId), [nights]);
  const track = useRef<HTMLUListElement>(null);
  const [idx, setIdx] = useState(0);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el || el.children.length === 0) return;
    const first = el.children[0] as HTMLElement;
    const step = first.offsetWidth + 14;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setIdx(atEnd ? items.length - 1 : Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  }, [items.length]);

  useEffect(() => { onScroll(); }, [onScroll]);

  const go = (d: number) => {
    const el = track.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement;
    el.scrollTo({ left: Math.max(0, idx + d) * (first.offsetWidth + 14), behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="rd-pick-h" className="rd-pick" data-testid="raffles-night-carousel">
      <h2 id="rd-pick-h" className="h2s">Pick a night</h2>
      <ul className="rd-car" ref={track} onScroll={onScroll}>
        {items.map((n) => (
          <li key={n.occurrenceId} className={`car${joined ? ' is-in' : ''}`}>
            <div className="art">
              <Flyer title={n.title} url={n.posterUrl} />
              {joined ? <span className="seal" data-testid="raffles-card-seal" aria-hidden="true"><Tick size={28} /></span> : null}
            </div>
            <p className="nm">{n.title}</p>
            {joined ? (
              <button
                type="button"
                className="go inb"
                data-testid="raffles-card-in"
                onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onBurst?.(r.left + r.width / 2, r.top + r.height / 2); }}
              ><span className="rtl-tick"><Tick size={18} />You&rsquo;re in</span></button>
            ) : (
              <button type="button" className="go arr" onClick={() => onEnter(n)} aria-label={`Enter ${n.title}`}>Enter</button>
            )}
          </li>
        ))}
      </ul>
      <div className="cnav">
        <button type="button" onClick={() => go(-1)} disabled={idx === 0} aria-label="Previous night">&larr;</button>
        <span data-testid="raffles-carousel-count">{idx + 1} of {items.length}</span>
        <button type="button" onClick={() => go(1)} disabled={idx >= items.length - 1} aria-label="Next night" data-testid="raffles-carousel-next">&rarr;</button>
      </div>
      <div className="prog" aria-hidden="true"><i style={{ width: `${((idx + 1) / items.length) * 100}%` }} /></div>
    </section>
  );
};

export default RaffleNightCarousel;
