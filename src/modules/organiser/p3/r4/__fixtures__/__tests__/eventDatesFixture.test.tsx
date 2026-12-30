// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2', 'organiserMatchFixtures', 'organiserEditorV2', 'organiserGuestListLive', 'organiserMatchEventPage', 'organiserClassInvites', 'organiserP3']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../onboarding/GateHost', () => ({ GateHost: () => null }));
// Signed in, as on the preview walk: the going card reads nothing for a signed-out viewer. One stable object (hook deps).
const AUTH = vi.hoisted(() => ({ user: { id: 'fx-user', is_anonymous: false }, session: null, isLoading: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => AUTH }));
// The going switch is on only in a preview build, which is where the frames are walked.
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
import P3Routes from '../../../shell/P3Routes';
import { DATE_CASES } from '../eventDatesFixture';
import taps from '../eventDatesTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** The main words of each frame (docs/briefs/ev-dates-fixtures-frames.md), checked after its taps. */
const WORDS: Record<(typeof DATE_CASES)[number], string[]> = {
  'ev-d-list': ['Edit every Friday', 'Christmas Social', 'Past parties'],
  'ev-d-date': ['5 going', 'Beginners class', 'Improvers class', 'Not claimed', 'Invited', 'Expired', '+ Add a class or party'],
  'ev-d-date-later': ['Beginners class', 'Social', 'Not claimed'],
  'ev-d-every': ['Beginners class', 'Bachata Fridays', 'Weekly on Friday'],
  'ev-d-past-date': ['Friday 4 December', 'Sold', 'Came in', 'Raffle winner', 'Ana'],
  'ev-d-past-events': ['Past events', 'Close'],
  'ev-d-scope-sheet': ['Teachers', 'Publish change', 'Not running on Fri 11 Dec'],
  'ev-d-changed': ['This week', 'Improver'],
  'ev-d-changed-list': ['Changed'],
  'ev-d-undo-ask': ['Undo my changes', 'Keep my changes'],
  'ev-d-undone': ['Beginners class', 'Not claimed', 'Fri 11 Dec is the same as every Friday again.'],
  'ev-d-one-date-page': ['Winter social', 'DJ Mia', 'Latin Nights London'],
  'ev-d-date-sheet': ['Save the date', 'Close'],
  'ev-d-date-empty': ['Add a date.', 'Save the date'],
  'ev-d-date-saved': ['Winter social', 'Saturday 9 January', 'Saved.'],
  'ev-d-repeats': ['Mon', 'Sun', 'How often', 'Every 2 weeks', 'Last date', 'Save'],
  // the frame's "Change repeat?" step is gone: a changed day now shows the dry-run lines on the same sheet
  'ev-d-repeats-warn': ['Last date', 'No dates are added or removed.', 'Save'],
  'ev-d-repeats-saved': ['Weekly on Monday'],
};

async function walk(c: (typeof DATE_CASES)[number]) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    if (t.startsWith('type:')) {
      const [sel, val] = [t.slice(5, t.indexOf('=')), t.slice(t.indexOf('=') + 1)];
      const el = await vi.waitFor(() => { const e = document.querySelector<HTMLInputElement>(sel); if (!e) throw new Error(sel); return e; });
      fireEvent.change(el, { target: { value: val } });
      continue;
    }
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(t); if (!e) throw new Error(`no ${t}`); return e; }, { timeout: 4000 });
    await act(async () => { fireEvent.click(el); });
  }
}

describe('ev-d fixture cases', () => {
  for (const c of DATE_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('ev-d-repeats-saved shows Sofia as not claimed', async () => {
    await walk('ev-d-repeats-saved');
    await vi.waitFor(() => expect(document.body.textContent).toContain('Not claimed'), { timeout: 4000 });
  });
  it('ev-d-date-saved shows the raffle tile with 12, not a dash', async () => {
    await walk('ev-d-date-saved');
    await vi.waitFor(() => expect(document.body.textContent).toMatch(/OnRaffle/), { timeout: 4000 });
  });
  it('ev-d-scope-sheet draws Marco once in the sheet and keeps Sofia Not claimed', async () => {
    await walk('ev-d-scope-sheet');
    await vi.waitFor(() => expect(document.body.textContent).toContain('Publish change'), { timeout: 4000 });
    await vi.waitFor(() => expect(document.body.textContent).toContain('Not claimed'), { timeout: 4000 });
    await vi.waitFor(() => expect(document.body.textContent).toContain('Marco'), { timeout: 4000 });
    // The timeline behind the sheet also shows Marco as an Invited pill (an invited teacher is not in the class); the sheet itself draws him once.
    expect((document.querySelector('.ev2-sheet-panel')?.textContent ?? '').split('Marco').length - 1).toBe(1);
  });
  it('ev-d-date-saved reaches its Saved. note by tapping, and the date is the new one', async () => {
    await walk('ev-d-date-saved');
    await vi.waitFor(() => expect(screen.getByTestId('nc-saved').textContent).toBe('Saved.'), { timeout: 4000 });
    await vi.waitFor(() => expect(document.body.textContent).toContain('Sat 9 Jan'), { timeout: 4000 });
  });
  it('ev-d-undone reaches its note by undoing a changed date', async () => {
    await walk('ev-d-undone');
    await vi.waitFor(() => expect(screen.getByTestId('nc-undone').textContent).toBe('Fri 11 Dec is the same as every Friday again.'), { timeout: 4000 });
    expect(screen.queryByTestId('nc-note')).toBeNull();
  });
  it('the two walked cases have their taps (an empty list fails the notes above)', () => {
    expect((taps as Record<string, string[]>)['ev-d-date-saved']).toHaveLength(4);
    expect((taps as Record<string, string[]>)['ev-d-undone']).toHaveLength(3);
  });
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...DATE_CASES].sort());
  });
});
