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
import { ABOUT_CASES, type AboutCase } from '../eventAboutFixture';
import taps from '../eventAboutTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** The main words of each frame (docs/briefs/ev-venue-desc-fixtures-a-frames.md), checked after its taps. Where the app words it differently (GAPs, listed in
 *  eventAboutFixture.ts): the date is "Friday 11 December" not "Fri 11 Dec"; the link count reads 1 (a link without https:// or www is not counted); the save note is "Saved for ... only" with Undo. */
const DESC = ['Description', 'Publish change', '\u2728 Write it for me', '\uD83E\uDDF9 Tidy my words'];
const VID = ['Video', 'Close'];
const EMPTY_VID = [...VID, '\u2B06 Upload from my phone', 'Add', 'YouTube or Vimeo link, or a short clip up to 50 MB.', 'Same every week.'];
const WORDS: Record<AboutCase, string[]> = {
  'ev-v-desc': [...DESC, 'This changes Friday 11 December only.'],
  'ev-v-desc-every': DESC,
  'ev-v-desc-empty': [...DESC, 'This changes Friday 11 December only.', 'To tidy, type or paste something first.'],
  'ev-v-desc-writing': [...DESC, 'Writing'],
  'ev-v-desc-written': [...DESC, 'Written from what is on this event. Check it.', 'Put my words back'],
  'ev-v-desc-tidying': [...DESC, 'Tidying'],
  'ev-v-desc-tidied': [...DESC, 'Spaced out. Check it.', 'Put my words back'],
  'ev-v-desc-undone': DESC,
  'ev-v-desc-links': [...DESC, '1 link. Dancers can tap it.'],
  'ev-v-desc-saved': ['Fri 11 Dec', 'Saved for Friday 11 December only', 'Beginners class', 'Share Fri 11 Dec'],
  'ev-v-video': EMPTY_VID,
  'ev-v-video-instagram': [...EMPTY_VID, 'Instagram and TikTok links do not play here. Upload the video instead.'],
  'ev-v-video-badlink': [...EMPTY_VID, 'Paste a YouTube or Vimeo link.'],
  'ev-v-video-added': ['Fri 11 Dec', 'Video is on every date.', '\u2713 Video', 'Description'],
  'ev-v-video-has': [...VID, 'Upload a different one', 'Remove video', 'Same every week.'],
  'ev-v-video-removed': EMPTY_VID,
};
const BOX: Partial<Record<AboutCase, string>> = {
  'ev-v-desc': 'Two classes, then social.', 'ev-v-desc-every': 'Two classes, then social.', 'ev-v-desc-empty': '', 'ev-v-desc-writing': 'Two classes, then social.',
  'ev-v-desc-written': 'Two classes, then social.', 'ev-v-desc-undone': 'Two classes, then social.', 'ev-v-desc-links': 'Book at https://example.com or instagram.com/example',
};

async function walk(c: AboutCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const typed = t.startsWith('type:') ? t.slice(5).split(/=(.*)/s) : null;
    const sel = typed ? typed[0] : t;
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(sel); if (!e) throw new Error(`no ${sel}`); return e; }, { timeout: 4000 });
    await act(async () => { if (typed) fireEvent.change(el, { target: { value: typed[1] } }); else fireEvent.click(el); });
  }
}

describe('ev-v fixture cases', () => {
  for (const c of ABOUT_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      if (c in BOX) await vi.waitFor(() => expect((document.querySelector('#ab-t') as HTMLTextAreaElement | null)?.value).toBe(BOX[c]), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...ABOUT_CASES].sort());
  });
  it('ev-v-desc-saved closes the sheet after the save', async () => {
    await walk('ev-v-desc-saved');
    await vi.waitFor(() => expect(document.querySelector('#ab-t')).toBeNull(), { timeout: 4000 });
  });
});
