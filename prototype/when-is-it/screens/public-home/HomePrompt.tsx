// MOCKUP ONLY. Home "To do" prompt (grid row 6) with made-up events, inside the real site frame.
// Built from the app's real class names (nb-chip, evs-pill, evs-btn, adf-fab). Wording: "When is your next one?"
// is the approved page's; the detail lines marked NEW COPY are not on the approved page.
import type { ReactNode } from 'react';
import { SiteFrame } from '../../shared/Frame';
import { EVENT_NAME, LAST_NIGHT_NONE, LAST_NIGHT_PAST, fmtDay } from './data';

export type HomeCase = 'home-empty' | 'home-one' | 'home-many' | 'home-past' | 'home-cancelled';

export const HOME_CASES: { id: string; label: string }[] = [
  { id: 'home-empty', label: 'Home prompt: event made with no dates yet' },
  { id: 'home-one', label: 'Home prompt: one event, no dates coming' },
  { id: 'home-many', label: 'Home prompt: two events with no dates, one with dates' },
  { id: 'home-past', label: 'Home prompt: last picked night has passed' },
  { id: 'home-cancelled', label: 'Home prompt: only coming night is cancelled' },
];

interface Row { name: string; note: string | null }

const OTHER_NAME = 'Example Sunday Practice';

const ROWS: Record<HomeCase, Row[]> = {
  'home-empty': [{ name: 'Example Friday Class', note: null }],
  'home-one': [{ name: EVENT_NAME, note: `Your last night was ${fmtDay(LAST_NIGHT_NONE)}.` }],
  'home-many': [
    { name: EVENT_NAME, note: `Your last night was ${fmtDay(LAST_NIGHT_NONE)}.` },
    { name: OTHER_NAME, note: null },
  ],
  'home-past': [{ name: EVENT_NAME, note: `Your last night was ${fmtDay(LAST_NIGHT_PAST)}.` }],
  // NEW COPY: a cancelled night is named in the row, the event is not called cancelled.
  'home-cancelled': [{ name: EVENT_NAME, note: `Your next night, ${fmtDay('2027-01-02')}, is cancelled.` }],
};

const pill = { color: '#17713a', background: '#e6f4ea' } as const;

export function renderHome(c: HomeCase): ReactNode {
  const rows = ROWS[c];
  const names = rows.map((r) => r.name).join(', ');
  return (
    <SiteFrame>
      <section className="mx-auto max-w-[430px] px-4 py-4" data-testid="home-todo">
        <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em]">To do</div>
        <div className="rounded-xl px-3 py-3" style={{ background: '#fff', border: '1.5px solid #d6d6d6' }}>
          <div className="text-[15px] font-bold">When is your next one?</div>
          {/* NEW COPY: detail line under the approved prompt */}
          <div className="mt-1 text-[12px]">{names} {rows.length === 1 ? 'has' : 'have'} no dates coming up.</div>
          <button type="button" className="adf-fab mt-3 w-full">When is your next one?</button>
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.name} className="rounded-xl px-3 py-2" style={{ border: '1.5px solid #d6d6d6' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold">{r.name}</span>
                <span className="evs-pill" style={pill}>Live</span>
              </div>
              {r.note && <div className="mt-1 text-[12px]">{r.note}</div>}
            </li>
          ))}
        </ul>
      </section>
    </SiteFrame>
  );
}
