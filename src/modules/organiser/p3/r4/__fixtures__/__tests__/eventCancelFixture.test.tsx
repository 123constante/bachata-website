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
import { CANCEL_CASES, type CancelCase } from '../eventCancelFixture';
import taps from '../eventCancelTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** The main words of each frame (docs/briefs/ev-cancel-fixtures-frames.md), checked after its taps. */
const WORDS: Record<CancelCase, string[]> = {
  'ev-c-ask-sold': ['Cancel Fri 11 Dec?', 'Dancers will see this date is cancelled.', '12 tickets sold.', 'See buyers', 'Yes, cancel it'],
  'ev-c-ask-nosales': ['Cancel Fri 11 Dec?', 'Dancers will see this date is cancelled.', 'Yes, cancel it'],
  'ev-c-cancelled-owner': ['This date is cancelled.', 'Put Fri 11 Dec back on'],
  'ev-c-cancelled-nosales': ['This date is cancelled.', 'Put Fri 11 Dec back on'],
  'ev-c-cancelled-team': ['This date is cancelled.', 'Put Fri 11 Dec back on'],
  'ev-c-back-on': ['Back on.', 'Beginners class', 'Cancel Fri 11 Dec'],
  'ev-c-one-why': ['Why is it off?', 'Dancers see your reason.', 'Venue closed', 'Venue not available', 'Teacher unavailable', 'Bank holiday', 'Low signups', 'No reason', 'Other'],
  'ev-c-one-confirm': ['Cancel the event on Saturday 19 December?', 'Dancers will see:', 'Venue closed', 'Cancelled', '12 tickets sold.', 'See buyers', 'Yes, cancel the event', 'Back'],
  'ev-c-one-confirm-noreason': ['Cancel the event on Saturday 19 December?', 'Dancers will see:', 'Cancelled', '12 tickets sold.', 'Yes, cancel the event'],
  'ev-c-one-cancelled': ['This date is cancelled.', 'Dancers see: Venue closed', 'Put Sat 19 Dec back on'],
  'ev-c-all-ask': ['Cancel every coming Friday?', 'Dancers will see each coming date is cancelled.', '12 tickets sold.', 'See buyers', 'Yes, cancel them all', 'Back'],
  'ev-c-all-ask-nosales': ['Cancel every coming Friday?', 'Dancers will see each coming date is cancelled.', 'Yes, cancel them all', 'Back'],
};

async function walk(c: CancelCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(t); if (!e) throw new Error(`no ${t}`); return e; }, { timeout: 4000 });
    await act(async () => { fireEvent.click(el); });
  }
}

describe('ev-c fixture cases', () => {
  for (const c of CANCEL_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...CANCEL_CASES].sort());
  });
});
