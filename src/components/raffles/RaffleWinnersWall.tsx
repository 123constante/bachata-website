// Winners wall under the open raffles on /raffles (mounted by RaffleRedesignA, which always passes medals).
// Fields shown: firstName, photo. No surname, phone or id. Timeline look (cream); list rows are styled by raffleTimeline.css.
import { useEffect, useRef, useState, type CSSProperties, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RaffleWinner } from '@/lib/raffleBoard';
import { flattenWinners, useWinnersWall, WINNERS_WALL_PAGE_SIZE, wallLetter, wallLine3, wallTint, type WallWinner } from '@/lib/raffleWinnersWall';

const SERIF = 'inherit';
const box: CSSProperties = { border: '2px solid #151311', padding: 12, color: '#6b6257', fontSize: 16 };
const cardStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 12, background: '#fffaf0', border: '2px solid #151311',
  padding: 10, marginBottom: 8, minHeight: 64, color: 'inherit', textDecoration: 'none',
};
const avBase: CSSProperties = { flex: 'none', width: 48, height: 48, borderRadius: '50%' };
const line: CSSProperties = { fontSize: 13, lineHeight: 1.3, display: 'block' };

const Avatar = ({ w }: { w: WallWinner }) => {
  const [broken, setBroken] = useState(false);
  if (w.avatarUrl && !broken) {
    return (
      <img src={w.avatarUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)}
        data-testid="winners-wall-photo" style={{ ...avBase, objectFit: 'cover' }} />
    );
  }
  const t = wallTint(w.firstName);
  return (
    <span data-testid="winners-wall-letter" aria-hidden="true"
      style={{ ...avBase, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 18, color: t.fg, background: t.bg }}>
      {wallLetter(w.firstName)}
    </span>
  );
};

const Card = ({ w }: { w: WallWinner }) => {
  const body = (
    <>
      <Avatar w={w} />
      <span style={{ minWidth: 0 }}>
        <span style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.15, color: '#151311', display: 'block' }}>{w.firstName}</span>
        <span style={{ ...line, color: '#151311' }}>Won a free night</span>
        <span style={{ ...line, color: '#6b6257' }}>{wallLine3(w)}</span>
      </span>
    </>
  );
  if (w.profileSlug) {
    return <Link to={`/dancers/${w.profileSlug}`} style={cardStyle} data-testid="winners-wall-card">{body}</Link>;
  }
  return <div style={cardStyle} data-testid="winners-wall-card">{body}</div>;
};

/** One-list mode: the parent hands down its medal components (avoids a circular import). */
export type WallMedals = {
  Item: ComponentType<{ n: number; children: ReactNode }>;
  Medal: ComponentType<{ w: RaffleWinner; photoOn: boolean }>;
};
const WALL_REVEAL_WRAP = WINNERS_WALL_PAGE_SIZE;
const toMedalWinner = (w: WallWinner): RaffleWinner => ({
  firstName: w.firstName, nightTitle: w.nightTitle, wonAt: w.wonAt,
  profileSlug: w.profileSlug ?? undefined, avatarUrl: w.avatarUrl ?? undefined,
});

export const RaffleWinnersWall = ({ medals }: { medals?: WallMedals }) => {
  const q = useWinnersWall();
  const winners = flattenWinners(q.data?.pages);
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = q;
  const canObserve = typeof IntersectionObserver !== 'undefined';

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !canObserve || !hasNextPage || isFetchingNextPage || isError) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [canObserve, hasNextPage, isFetchingNextPage, isError, fetchNextPage, winners.length]);

  const firstLoading = q.isPending && !q.isError;
  return (
    <section aria-labelledby="rdw-h" data-testid="raffles-winners-wall" style={{ margin: '0 0 16px' }}>
      <style>{'@media (prefers-reduced-motion:no-preference){@keyframes rdw-pulse{50%{opacity:.55}}.rdw-sk{animation:rdw-pulse 1.4s ease-in-out infinite}}'}</style>
      <h2 id="rdw-h" className="h2s">Winners</h2>
      {firstLoading ? (
        <div role="status" aria-busy="true" data-testid="winners-wall-loading">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rdw-sk" style={{ height: 48, borderTop: '2px solid #151311', background: '#e7dcc7', marginBottom: 2 }} />
          ))}
        </div>
      ) : null}
      {medals ? (
        winners.length > 0 ? (
          <ul className="wl" data-testid="winners-wall-medals">
            {winners.map((w, i) => (
              <medals.Item key={w.winId} n={i % WALL_REVEAL_WRAP}>
                <medals.Medal w={toMedalWinner(w)} photoOn />
              </medals.Item>
            ))}
          </ul>
        ) : null
      ) : winners.map((w) => <Card key={w.winId} w={w} />)}
      {!firstLoading && !q.isError && winners.length === 0 ? (
        <p data-testid="winners-wall-empty" className="lead" style={{ margin: 0 }}>No winners yet. Enter and you could be first.</p>
      ) : null}
      {q.isFetchingNextPage ? (
        <p style={{ color: '#6b6257', fontSize: 14, padding: '8px 0', margin: 0 }}>Loading older winners&hellip;</p>
      ) : null}
      {q.isError ? (
        <div role="alert" data-testid="winners-wall-error" style={box}>
          <p style={{ margin: '0 0 8px' }}>Couldn&rsquo;t load winners.</p>
          <button type="button" onClick={() => void (q.data ? fetchNextPage() : q.refetch())}
            style={{ minHeight: 48, padding: '0 16px', background: '#fffaf0', color: '#151311', fontWeight: 800, fontSize: 16, border: '2px solid #151311' }}>
            Try again
          </button>
        </div>
      ) : null}
      {hasNextPage && !q.isError ? (
        canObserve ? <div ref={sentinel} data-testid="winners-wall-sentinel" style={{ height: 1 }} /> : (
          <button type="button" data-testid="winners-wall-more" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}
            style={{ display: 'block', width: '100%', minHeight: 48, padding: '0 16px', background: '#fffaf0', color: '#151311', fontWeight: 800, fontSize: 16, border: '2px solid #151311' }}>
            Show more
          </button>
        )
      ) : null}
    </section>
  );
};
