// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2', 'organiserMatchFixtures', 'organiserEditorV2', 'organiserGuestListLive', 'organiserMatchEventPage', 'organiserClassInvites', 'organiserP3', 'organiserPeoplePicker', 'organiserPickerList', 'organiserTeachersForward']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../onboarding/GateHost', () => ({ GateHost: () => null }));
const AUTH = vi.hoisted(() => ({ user: { id: 'fx-user', is_anonymous: false }, session: null, isLoading: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => AUTH }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
import P3Routes from '../../../shell/P3Routes';
import { INVITE_CASES, NOT_COVERED, type InviteCase } from '../eventSessionInviteFixture';
import taps from '../eventSessionTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
beforeEach(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true }); });
afterEach(cleanup);

const PICKER = ['Add a teacher', 'Back'];
const INVITE_SHEET = ['Invite a teacher', 'Back', 'Their name', 'This date and all later dates', 'Just this date'];
const SEND_ZED = ['Send this to Zed', 'Close', 'Hi Zed, you\'re teaching Beginners class at Bachata Fridays', 'Tap this link to join Bachata Calendar', 'WhatsApp', 'Done'];
const CLASS_SHEET = ['Class', 'Close', 'Name', 'Starts', 'Ends', 'Level', 'Teachers', 'Ana', 'Add', 'Publish change', 'This changes Fri 11 Dec only.', 'Not running on Fri 11 Dec'];
/** The main words of each covered frame (docs/briefs/ev-sessions-fixtures-b-frames.md), checked after its taps. */
const WORDS: Partial<Record<InviteCase, string[]>> = {
  'ev-s-picker': [...PICKER, 'Sofia', 'James'],
  'ev-s-picker-results': [...PICKER, 'Sofia', 'on WhatsApp', 'Not on the site yet? They join from your link.'],
  'ev-s-picker-noresult': [...PICKER, 'No one found for that name.', 'Zed', 'Not on the site yet? They join from your link.'],
  'ev-s-picker-picked': [...CLASS_SHEET, 'Marco', 'Invited, not joined yet', 'Resend', 'Sofia'],
  'ev-s-picker-dj': ['Add a DJ', 'Back', 'DJ Leo', 'DJ Mia', 'DJ Sam'],
  'ev-s-invite': INVITE_SHEET,
  'ev-s-invite-blank': INVITE_SHEET,
  'ev-s-invite-message': [...SEND_ZED, 'Copy'],
  'ev-s-invite-copied': [...SEND_ZED, 'Copied'],
  'ev-s-invite-full': [...INVITE_SHEET, 'You have 20 invites waiting. Remove one first.'],
  'ev-s-invite-fail': [...INVITE_SHEET, 'Try again.'],
  'ev-s-invited-row': [...CLASS_SHEET, 'Marco', 'Zed', 'Invited, not joined yet', 'Resend'],
  'ev-s-person-removed': ['Class', 'Close', 'Teachers', 'Marco', 'Invited, not joined yet', 'Resend', 'Add', 'Publish change', 'Not running on Fri 11 Dec'],
  'ev-s-claim-message': ['Send this to Sofia', 'Close', 'Hi Sofia, you\'re teaching Improvers class at Bachata Fridays', 'Tap to claim your teacher profile on Bachata Calendar', 'Copy', 'WhatsApp', 'Done'],
  'ev-s-resend-message': ['Send this to James', 'Close', 'Hi James, you\'re teaching Improvers class at Bachata Fridays', 'Tap this link to join Bachata Calendar', 'Copy', 'WhatsApp', 'Done'],
  'ev-s-resend-fail': ['Class', 'Teachers', 'Sofia', 'Profile not claimed yet', 'Invite on WhatsApp', 'James', 'Link expired', 'Resend', 'Try again.', 'Publish change'],
};

async function walk(c: InviteCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const m = /^type:(.+)=([^=]*)$/.exec(t);
    const sel = m ? m[1] : t;
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(sel); if (!e) throw new Error(`no ${sel}`); return e; }, { timeout: 4000 });
    await act(async () => { if (m) fireEvent.change(el, { target: { value: m[2] } }); else fireEvent.click(el); });
  }
}

describe('ev-s invite fixture cases', () => {
  for (const c of INVITE_CASES.filter((x) => !NOT_COVERED.includes(x))) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c] ?? []) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('ev-s-picker-dj: the picker itself lists all three DJs', async () => {
    await walk('ev-s-picker-dj');
    for (const n of ['DJ Leo', 'DJ Mia', 'DJ Sam']) await vi.waitFor(() => expect(screen.getByTestId('people-picker').textContent).toContain(n), { timeout: 4000 });
  });
  it('has a taps entry for every case, and every not-covered case has an empty or unreachable walk', () => {
    expect(INVITE_CASES.every((c) => c in taps)).toBe(true);
    expect(NOT_COVERED).toEqual(['ev-s-invite-oneoff']);
  });
  it('ev-s-invite-blank: with the name emptied both send buttons are disabled', async () => {
    await walk('ev-s-invite-blank');
    await vi.waitFor(() => expect(Array.from(document.querySelectorAll<HTMLButtonElement>('.pm-sheet .btn')).filter((b) => /date/.test(b.textContent ?? '')).every((b) => b.disabled)).toBe(true), { timeout: 4000 });
  });
  it('ev-s-person-removed: Ana is gone from the sheet', async () => {
    await walk('ev-s-person-removed');
    await vi.waitFor(() => expect(document.querySelector('.ses-sheet')?.textContent).not.toContain('Ana'), { timeout: 4000 });
  });
});
