import { Suspense, useState, type CSSProperties } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { P3Row } from '@/modules/organiser/p3/data/home';

const WhenPromptSheet = lazyWithRetry(() => import('./WhenPromptSheet'));

const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 12, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontFamily: 'inherit', cursor: 'pointer' };
const CARD: CSSProperties = { background: '#fff', border: '1px solid #e4dbd2', borderRadius: 20, color: '#1d0a03' };
/** The two screens' own sizes, as drawn. */
const LOOK = {
  home: { card: { ...CARD, padding: 20 }, btn: { ...BTN, fontWeight: 700 }, note: { fontSize: 15, color: '#6b5a50', margin: '8px 0 0' } },
  events: { card: { ...CARD, padding: '22px 20px 20px' }, btn: { ...BTN, fontWeight: 600 }, note: { fontSize: 16, color: '#5f5248', margin: '8px 0 0' } },
} as const;

/** The sheet kept this event's choices for a trip to sign in (its key, WhenIsItSheet.tsx): open it again. */
const keptFor = (id: string): boolean => { try { return sessionStorage.getItem(`whenIsIt:${id}`) !== null; } catch { return false; } };

/**
 * A live repeating event with nothing coming up. The list reads every repeating kind as 'weekly' (data/home.ts); one-offs,
 * courses and festivals that are over are finished, not waiting for a date. A cancelled night is not a coming one.
 */
const needsDates = (r: P3Row): boolean => r.lifecycle === 'live' && r.kind === 'weekly' && r.upcoming === 0;

/** "When is your next one?": one prompt, for the first event with no date coming. Nothing for a person who cannot change dates. */
export function WhenPrompt({ rows, role, today, look }: { rows: readonly P3Row[]; role: string | null | undefined; today: string; look: keyof typeof LOOK }) {
  const canEdit = role === 'owner' || role === 'manager';
  const ask = canEdit ? rows.find(needsDates) ?? null : null;
  // The event the sheet is about stays the same while the list behind it is read again.
  const [openId, setOpenId] = useState<string | null>(() => (canEdit ? rows.find((r) => needsDates(r) && keptFor(r.id))?.id ?? null : null));
  const s = LOOK[look];
  return (
    <>
      {ask && (
        <section style={s.card} data-testid="home-when-prompt">
          <p style={s.note}>{ask.name} has no dates coming up.</p>
          <button type="button" style={s.btn} onClick={() => setOpenId(ask.id)} data-testid="home-when-open">When is your next one?</button>
        </section>
      )}
      {openId && <Suspense fallback={null}><WhenPromptSheet seriesId={openId} today={today} onClose={() => setOpenId(null)} /></Suspense>}
    </>
  );
}
