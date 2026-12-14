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
const AUTH = vi.hoisted(() => ({ user: { id: 'fx-user', is_anonymous: false }, session: null, isLoading: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => AUTH }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
import P3Routes from '../../../shell/P3Routes';
import { SESSION_CASES, type SessionCase } from '../eventSessionFixture';
import taps from '../eventSessionTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

const SHEET_CLASS = ['Close', 'Name', 'Starts', 'Ends', 'Level', 'Beginner', 'Improver', 'Intermediate', 'Advanced', 'Teachers', 'Ana', 'Marco', 'Add', 'Publish change'];
/** The night's sheet also carries the invite line of an invited teacher; the Every tab's sheet has no invites. */
const INVITED = ['Invited, not joined yet', 'Resend'];
const NIGHT = ['Bachata Fridays', 'Beginners class', 'Improvers class', 'Social', '+ Add a class or party', 'Venue', 'Tickets', 'Flyer', 'Video', 'Description', '5 going', 'Sold', 'Guests', 'In the raffle', 'Share Fri 11 Dec'];
/** The main words of each frame (docs/briefs/ev-sessions-fixtures-a-frames.md), checked after its taps. */
const WORDS: Record<SessionCase, string[]> = {
  'ev-s-add': ['Add a class or party', 'Close', 'Type', 'Class', 'Masterclass', 'Party', 'Performance', 'Name', 'Starts', 'Ends', 'Level', 'Beginner', 'Teachers', 'Add', 'Add it'],
  'ev-s-add-party': ['Add a class or party', 'Type', 'Name', 'Starts', 'Ends', 'DJs', 'Add', 'Add it'],
  'ev-s-add-performance': ['Add a class or party', 'Type', 'Name', 'Starts', 'Ends', 'The team adds performers.', 'Add it'],
  'ev-s-add-masterclass': ['Add a class or party', 'Type', 'Masterclass', 'Name', 'Starts', 'Ends', 'Level', 'Teachers', 'Add', 'Add it'],
  'ev-s-added': [...NIGHT, 'This week', 'Not claimed', 'Expired', 'Invited', 'DJ Leo'],
  'ev-s-edit-class': ['Class', ...SHEET_CLASS, ...INVITED, 'This changes Fri 11 Dec only.', 'Not running on Fri 11 Dec'],
  'ev-s-edit-class-invites': ['Class', 'Close', 'Teachers', 'Sofia', 'Profile not claimed yet', 'Invite on WhatsApp', 'James', 'Link expired', 'Resend', 'Add', 'This changes Fri 11 Dec only.', 'Publish change', 'Not running on Fri 11 Dec'],
  'ev-s-edit-party': ['Party', 'Close', 'Name', 'Starts', 'Ends', 'DJs', 'DJ Leo', 'Add', 'This changes Fri 11 Dec only.', 'Publish change', 'Not running on Fri 11 Dec'],
  'ev-s-edit-every': [...SHEET_CLASS, 'Beginners class', 'Remove this one'],
  'ev-s-edit-rooms': ['Class', ...SHEET_CLASS, ...INVITED, 'Room', 'Main room', 'Studio', 'This changes Fri 11 Dec only.', 'Not running on Fri 11 Dec'],
  'ev-s-rooms-timeline': ['Bachata Fridays', 'Beginners class', 'to 9pm \u00b7 Beginner \u00b7 Main room', 'Sensual class', 'to 9pm \u00b7 Intermediate \u00b7 Studio', 'Social', 'to 2am \u00b7 Main room', 'Sofia', 'Not claimed', 'DJ Leo', '+ Add a class or party', '5 going', 'Share Fri 11 Dec'],
  'ev-s-not-running': [...NIGHT, 'This week', 'Not on this week', 'Not claimed', 'Expired'],
  'ev-s-not-running-sheet': ['Class', ...SHEET_CLASS, ...INVITED, 'This changes Fri 11 Dec only.', 'Running again on Fri 11 Dec'],
  'ev-s-removed': ['Every Friday', 'Bachata Fridays', 'Beginners class', 'Improvers class', 'Not claimed', 'Expired', '+ Add a class or party', 'Venue', 'Tickets', 'Share the event'],
};

async function walk(c: SessionCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const m = /^type:(.+)=([^=]*)$/.exec(t);
    const sel = m ? m[1] : t;
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(sel); if (!e) throw new Error(`no ${sel}`); return e; }, { timeout: 4000 });
    await act(async () => { if (m) fireEvent.change(el, { target: { value: m[2] } }); else fireEvent.click(el); });
  }
}

describe('ev-s fixture cases', () => {
  for (const c of SESSION_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).filter((k) => (SESSION_CASES as readonly string[]).includes(k)).sort()).toEqual([...SESSION_CASES].sort());
  });
  it('ev-s-add-performance: the read-only hint uses the ses-why style, like the "changes only" line', async () => {
    await walk('ev-s-add-performance');
    await vi.waitFor(() => expect(Array.from(document.querySelectorAll('.ses-why')).some((e) => e.textContent === 'The team adds performers.')).toBe(true), { timeout: 4000 });
  });
  it('ev-s-edit-class-invites: James (expired invite) is not a stored person, so the sheet lists him once', async () => {
    await walk('ev-s-edit-class-invites');
    await vi.waitFor(() => expect(document.querySelector('.ses-sheet')).not.toBeNull(), { timeout: 4000 });
    const sheet = document.querySelector('.ses-sheet') as HTMLElement;
    expect((sheet.textContent ?? '').match(/James/g)).toHaveLength(1);
    expect(sheet.textContent).toContain('Link expired');
  });
  it('ev-s-added closes the sheet after the save and keeps the new class on the night', async () => {
    await walk('ev-s-added');
    await vi.waitFor(() => expect(document.querySelector('.ses-sheet')).toBeNull(), { timeout: 4000 });
  });
});
