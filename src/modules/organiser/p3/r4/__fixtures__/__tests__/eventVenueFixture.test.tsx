// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { supabase } from '@/integrations/supabase/client';
import P3Routes from '../../../shell/P3Routes';
import { VENUE_CASES, type VenueCase } from '../eventVenueFixture';
import taps from '../eventVenueTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
// The venue screens here include adding a venue, which only exists with the venue-add switch on.
beforeEach(() => { vi.stubEnv('VITE_ENABLE_VENUE_ADD', 'true'); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

/** The main words of each frame (docs/briefs/ev-venue-desc-fixtures-c1-frames.md), checked after its taps. Differences are listed in eventVenueFixture.ts. */
const CHOOSE = ['Find it by', 'Close', 'Now: The Vaults Bar, Soho', 'Venue name', 'Postcode', 'Google Maps link', 'Back'];
const TYPED = (t: string) => [t, 'Close', 'Find it', 'Back'];
const FORM = ['Add a venue', 'Close', 'Drag the pin if it\u2019s in the wrong spot', 'Name', 'Number and street', 'City', 'Postcode', 'Nearest station: ', 'Parking nearby: ', 'Website and phone', 'Photo', 'Floor, bar, cloakroom', 'Save venue', 'Start again'];
const NIGHT = ['My events', 'Live now for', 'Beginners class', 'Improvers class', 'Social', 'Share Fri 11 Dec'];
const WORDS: Record<VenueCase, string[]> = {
  'ev-v-venue-findby': [...CHOOSE, 'This changes Fri 11 Dec only.'],
  'ev-v-venue-findby-every': CHOOSE,
  'ev-v-venue-name': TYPED('Venue name'),
  'ev-v-venue-postcode': TYPED('Postcode'),
  'ev-v-venue-link': TYPED('Google Maps link'),
  'ev-v-venue-results': ['Which one is it?', 'Close', 'The Vaults Bar', 'Soho · already on Bachata Calendar', 'Sample Dance Rooms', '14 Example Road, E1 1AA', 'Vaults Basement', '2 Example Street, W1 1AA', 'None of these'],
  'ev-v-venue-find-empty': ['Venue name', 'Close', 'Type it first.', 'Find it', 'Back'],
  'ev-v-venue-nearby': ['Add a venue', 'Close', 'Is it The Vaults Bar?', 'We already have a venue 40 m away: The Vaults Bar, Soho.', 'Yes, use that one', 'No, it’s a different place'],
  'ev-v-venue-none-of-these': [...CHOOSE, 'This changes Fri 11 Dec only.'],
  'ev-v-venue-form': FORM,
  'ev-v-venue-form-noname': [...FORM, 'Add the venue name to save.'],
  'ev-v-venue-web': ['Website and phone', 'Close', 'Website', 'Phone', 'Dancers see the website and phone number on the venue page.', 'Done'],
  'ev-v-venue-photo': ['Photo', 'Close', 'Add a photo', 'Done'],
  'ev-v-venue-dancers': ['For dancers', 'Close', 'Step-free / wheelchair access', 'Floor', 'Wood', 'Sprung', 'Tiles', 'Concrete', 'Cloakroom', 'Bar', 'Free water', 'Skip any you don\u2019t know. Skipped ones don\u2019t show to dancers.', 'Done'],
  'ev-v-venue-saved': NIGHT,
  'ev-v-venue-existing-saved': NIGHT,
  'ev-v-venue-isthis': ['Is this it?', 'Close', 'Sample Dance Rooms', 'Street14 Example Road', 'PostcodeE1 1AA', 'Contact for dancers', 'Website', 'Phone', 'Yes, save venue', 'Change or add details', 'No, start again'],
};

async function walk(c: VenueCase) {
  vi.spyOn(supabase, 'from');
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const typed = t.startsWith('type:') ? t.slice(5).split(/=(.*)/s) : null;
    const sel = typed ? typed[0] : t;
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(sel); if (!e || (e as HTMLButtonElement).disabled) throw new Error(`no ${sel}, or it is still disabled`); return e; }, { timeout: 4000 });
    await act(async () => { if (typed) fireEvent.change(el, { target: { value: typed[1] } }); else fireEvent.click(el); });
  }
}

describe('ev-v-venue fixture cases', () => {
  for (const c of VENUE_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
      // The night's venue change is the one written change; the page says so only when the night owns a venue.
      if (c === 'ev-v-venue-saved') await vi.waitFor(() => expect(document.body.textContent).toContain('Undo your changes here'), { timeout: 4000 });
      if (c === 'ev-v-venue-existing-saved') expect(document.body.textContent).not.toContain('Undo your changes here');
      // The night has a venue id: its rooms must come from the seeded cache, never from the database.
      expect(vi.mocked(supabase.from).mock.calls.map((a) => String(a[0]))).not.toContain('venue_rooms');
      // C2: no case reads any table at all (the sheet, the save and the page after it answer from the cache and the local stubs).
      expect(vi.mocked(supabase.from)).not.toHaveBeenCalled();
    });
  }
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...VENUE_CASES].sort());
  });
  it('no case reaches the network: fetch is local while a venue case is mounted and back after unmount', async () => {
    const before = globalThis.fetch;
    const view = at('ev-v-venue-name');
    await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
    expect(globalThis.fetch).not.toBe(before);
    view.unmount();
    expect(globalThis.fetch).toBe(before);
  });
});
