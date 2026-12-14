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
import { supabase } from '@/integrations/supabase/client';
import P3Routes from '../../../shell/P3Routes';
import { FLYER_CASES, type FlyerCase } from '../eventFlyerFixture';
import taps from '../eventFlyerTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** The main words of each frame (docs/briefs/ev-venue-desc-fixtures-b-frames.md), checked after its taps. Differences are listed in eventFlyerFixture.ts. */
const GRID = ['Flyer and photos', 'Close', 'Tap a picture to move it, remove it or make it the main one.', '\u2605 Main', '+ Add', 'Done'];
const NIGHT = 'This changes Friday 11 December only.';
const TILE = ['Close', '\u2605 Make it the main picture', '\u2190 Move earlier', 'Move later \u2192', 'Remove', 'Back to all pictures'];
const WORDS: Record<FlyerCase, string[]> = {
  'ev-v-flyer': [...GRID, NIGHT],
  'ev-v-flyer-every': GRID,
  'ev-v-flyer-main': ['Main picture', 'Close', 'Dancers see this one first.', '\u2190 Move earlier', 'Move later \u2192', 'Remove', 'Back to all pictures'],
  'ev-v-flyer-add': ['Add', 'Close', 'Photos from your phone', 'Back to all pictures'],
  'ev-v-flyer-added': [...GRID, NIGHT],
  'ev-v-flyer-photo': ['Photo', ...TILE],
  'ev-v-flyer-empty': ['Flyer and photos', 'Close', 'Start with your flyer.', NIGHT, '+ Add', 'Done'],
  'ev-v-flyer-video-tile': ['Video', ...TILE, 'A video cannot be the main picture.'],
  'ev-v-flyer-full': ['Flyer and photos', 'Close', NIGHT, 'Full', '10 of 10. Remove one to add another.', 'Done'],
};

async function walk(c: FlyerCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const typed = t.startsWith('type:') ? t.slice(5).split(/=(.*)/s) : null;
    const sel = typed ? typed[0] : t;
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(sel); if (!e) throw new Error(`no ${sel}`); return e; }, { timeout: 4000 });
    await act(async () => { if (typed) fireEvent.change(el, { target: { value: typed[1] } }); else fireEvent.click(el); });
  }
}

describe('ev-v-flyer fixture cases', () => {
  for (const c of FLYER_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...FLYER_CASES].sort());
  });
  it('full: the add tile is disabled', async () => {
    await walk('ev-v-flyer-full');
    expect((document.querySelector('[data-testid="fl-add-tile"]') as HTMLButtonElement).disabled).toBe(true);
  });
  it('storage is faked while a flyer case is mounted (no real upload) and the real one is back after unmount', async () => {
    const realFrom = vi.spyOn(supabase.storage, 'from');
    const before = supabase.storage;
    const view = at('ev-v-flyer-add');
    await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
    const res = await supabase.storage.from('flyers').upload('a/b.jpg', new Blob(['x']));
    expect(res.error).toBeNull();
    expect(supabase.storage.from('flyers').getPublicUrl('a/b.jpg').data.publicUrl).toBe('https://example.invalid/a/b.jpg');
    expect(realFrom).not.toHaveBeenCalled();
    view.unmount();
    expect(supabase.storage).toBe(before);
    realFrom.mockRestore();
  });
});
