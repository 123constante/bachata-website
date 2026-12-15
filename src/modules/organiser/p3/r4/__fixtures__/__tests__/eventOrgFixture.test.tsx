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
import { ORG_CASES, type OrgCase } from '../eventOrgFixture';
import taps from '../eventOrgTaps.json';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** The main words of each frame (docs/briefs/ev-organisers-fixtures-frames.md), checked after its taps. */
const WORDS: Record<OrgCase, string[]> = {
  'ev-o-box': ['Organisers', 'Close', 'Latin Nights London', 'Your organiser page', 'Sunday Social Crew', 'Done'],
  'ev-o-mine': ['Organisers', 'Latin Nights London', 'Sunday Social Crew', 'Your organiser page stays on', 'It is how you run this event. To hand the event over, ask the team.', 'Ask the team', 'Done'],
  'ev-o-added': ['Organisers', 'Latin Nights London', 'Sunday Social Crew', 'All your organiser pages are on', 'Ask the team', 'Done'],
  'ev-o-other-off': ['Latin Nights London', 'Sunday Social Crew', 'Mambo Collective comes off when you tap Done.', 'Done'],
  'ev-o-two-pages': ['Latin Nights London', 'Your organiser page', 'Mambo Collective', 'Sunday Social Crew', 'Done'],
  'ev-o-ask-team': ['Ask the team', 'Back', 'This sends a message to the Bachata Calendar team.', 'WhatsApp the team'],
  'ev-o-saved': ['Every Friday', 'Bachata Fridays', 'Beginners class', 'Organisers', 'Latin Nights London, Sunday Social Crew', 'Share the event'],
  'ev-o-oneoff-box': ['Organisers', 'Close', 'Latin Nights London', 'Your organiser page', 'Sunday Social Crew', 'Done'],
};

async function walk(c: OrgCase) {
  at(c);
  await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
  for (const t of (taps as Record<string, string[]>)[c]) {
    const el = await vi.waitFor(() => { const e = document.querySelector<HTMLElement>(t); if (!e) throw new Error(`no ${t}`); return e; }, { timeout: 4000 });
    await act(async () => { fireEvent.click(el); });
  }
}

describe('ev-o fixture cases', () => {
  for (const c of ORG_CASES) {
    it(`${c} renders, and after its taps shows the frame's main words`, async () => {
      await walk(c);
      for (const w of WORDS[c]) await vi.waitFor(() => expect(document.body.textContent).toContain(w), { timeout: 4000 });
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it.each(['ev-o-other-off', 'ev-o-two-pages'] as const)('%s starts from the two-room night (room names, no James)', async (c) => {
    at(c);
    await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
    await vi.waitFor(() => expect(document.querySelector('[data-testid="nn-timeline"]')?.textContent).toContain('to 9pm \u00b7 Beginner \u00b7 Main room'), { timeout: 4000 });
    const t = document.querySelector('[data-testid="nn-timeline"]')?.textContent ?? '';
    for (const w of ['Sensual class', 'Studio', 'Social', 'DJ Leo', 'Sofia', 'Marco']) expect(t).toContain(w);
    expect(t).not.toContain('James');
  });
  it.each(['ev-o-other-off', 'ev-o-two-pages'] as const)('%s shows Not claimed on Sofia in the two-room night', async (c) => {
    at(c);
    await screen.findByTestId('r4-shell', {}, { timeout: 6000 });
    await vi.waitFor(() => expect(document.querySelector('[data-testid="nn-timeline"]')?.textContent).toContain('Sofia'), { timeout: 4000 });
    await vi.waitFor(() => expect(document.querySelector('[data-testid="nn-timeline"]')?.textContent).toContain('Not claimed'), { timeout: 4000 });
  });
  it('has a taps entry for every case', () => {
    expect(Object.keys(taps).sort()).toEqual([...ORG_CASES].sort());
  });
  it('ev-o-saved leaves the box closed', async () => {
    await walk('ev-o-saved');
    await vi.waitFor(() => expect(document.querySelector('[data-testid="org-done"]')).toBeNull(), { timeout: 4000 });
  });
});
