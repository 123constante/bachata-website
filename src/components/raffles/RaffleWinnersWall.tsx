// Winners wall under the open raffles on /raffles (flag raffleWinnersWallPage, mounted by RaffleRedesignA).
// Fields shown: firstName, photo, night title + day. No surname, phone or id. Styles are inline (no 6th file).
import { useEffect, useRef, useState, type CSSProperties, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RaffleWinner } from '@/lib/raffleBoard';
import { flattenWinners, useWinnersWall, WINNERS_WALL_PAGE_SIZE, wallLetter, wallLine3, wallTint, type WallWinner } from '@/lib/raffleWinnersWall';

const SERIF = "Georgia,'Times New Roman',serif";
const box: CSSProperties = { border: '1px solid #32271A', borderRadius: 10, padding: 10, textAlign: 'center', color: '#A99C88' };
const cardStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 12, background: '#130E09', border: '1px solid #32271A',
  borderRadius: 10, padding: 10, marginBottom: 8, minHeight: 64, color: 'inherit', textDecoration: 'none',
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
      style={{ ...avBase, display: 'grid', placeItems: 'center', font: `italic 900 18px ${SERIF}`, color: t.fg, background: t.bg }}>
      {wallLetter(w.firstName)}
    </span>
  );
};

const Card = ({ w }: { w: WallWinner }) => {
  const body = (
    <>
      <Avatar w={w} />
      <span style={{ minWidth: 0 }}>
        <span style={{ font: `italic 900 17px/1.15 ${SERIF}`, color: '#FFD58A', display: 'block' }}>{w.firstName}</span>
        <span style={{ ...line, color: '#FBF4EA' }}>Won a free night</span>
        <span style={{ ...line, color: '#A99C88' }}>{wallLine3(w)}</span>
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
export const WALL_REVEAL_WRAP = WINNERS_WALL_PAGE_SIZE;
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
      <h2 id="rdw-h" className={medals ? 'rd-h2 rd-h2-c' : undefined} style={medals ? undefined : { font: `italic 900 22px/1.1 ${SERIF}`, color: '#FFD58A', margin: '14px 0 8px' }}>Winners</h2>
      {firstLoading ? (
        <div role="status" aria-busy="true" data-testid="winners-wall-loading">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rdw-sk" style={{ height: 64, borderRadius: 10, border: '1px solid #32271A', marginBottom: 8, background: 'linear-gradient(90deg,#130E09,#1d1610,#130E09)' }} />
          ))}
        </div>
      ) : null}
      {medals ? (
        winners.length > 0 ? (
          <ul className="rd-medals" data-testid="winners-wall-medals">
            {winners.map((w, i) => (
              <medals.Item key={w.winId} n={i % WALL_REVEAL_WRAP}>
                <medals.Medal w={toMedalWinner(w)} photoOn />
              </medals.Item>
            ))}
          </ul>
        ) : null
      ) : winners.map((w) => <Card key={w.winId} w={w} />)}
      {!firstLoading && !q.isError && winners.length === 0 ? (
        <p data-testid="winners-wall-empty" style={{ ...box, margin: 0 }}>No winners yet. Enter and you could be first.</p>
      ) : null}
      {q.isFetchingNextPage ? (
        <p style={{ textAlign: 'center', color: '#A99C88', fontSize: 12.5, padding: 8, margin: 0 }}>Loading older winners&hellip;</p>
      ) : null}
      {q.isError ? (
        <div role="alert" data-testid="winners-wall-error" style={box}>
          <p style={{ margin: '0 0 8px' }}>Couldn&rsquo;t load winners.</p>
          <button type="button" onClick={() => void (q.data ? fetchNextPage() : q.refetch())}
            style={{ minHeight: 44, padding: '0 18px', borderRadius: 999, background: '#FFA600', color: '#150B00', font: '800 14px system-ui', border: 0 }}>
            Try again
          </button>
        </div>
      ) : null}
      {hasNextPage && !q.isError ? (
        canObserve ? <div ref={sentinel} data-testid="winners-wall-sentinel" style={{ height: 1 }} /> : (
          <button type="button" data-testid="winners-wall-more" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}
            style={{ display: 'block', margin: '0 auto', minHeight: 44, padding: '0 18px', borderRadius: 999, background: '#FFA600', color: '#150B00', font: '800 14px system-ui', border: 0 }}>
            Show more
          </button>
        )
      ) : null}
    </section>
  );
};
