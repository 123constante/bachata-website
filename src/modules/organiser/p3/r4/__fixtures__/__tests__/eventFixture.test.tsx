// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const f = vi.hoisted(() => ({ eventPage: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2', 'organiserMatchFixtures', 'organiserEditorV2', 'organiserGuestListLive']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? f.eventPage : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../onboarding/GateHost', () => ({ GateHost: () => null }));
import P3Routes from '../../../shell/P3Routes';
import { EVENT_FIXTURE_CASES } from '../eventFixture';

const at = (c: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/account/p3/fixture/event?case=${c}`]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); f.eventPage = true; });

describe('event fixture page', () => {
  for (const c of EVENT_FIXTURE_CASES) {
    it(`case ${c} renders (not the unknown-case message)`, async () => {
      at(c);
      await screen.findByTestId('r4-shell');
      expect(screen.queryByTestId('event-fixture-unknown')).toBeNull();
    });
  }
  it('an unknown case says so', async () => {
    at('nope');
    await screen.findByTestId('event-fixture-unknown');
  });
  it('flag on: the event page has no exit bar and no bottom tabs; My events keeps its tabs', async () => {
    at('ev-every');
    await screen.findByTestId('r4-shell');
    expect(screen.queryByTestId('r4-back')).toBeNull();
    expect(document.querySelector('nav.r4-tabs')).toBeNull();
    cleanup();
    at('ev-paused');
    await screen.findByTestId('r4-shell');
    expect(document.querySelector('nav.r4-tabs')).not.toBeNull();
  });
  it('flag off: the event page keeps the exit bar and tabs', async () => {
    f.eventPage = false;
    at('ev-every');
    await screen.findByTestId('r4-shell');
    expect(screen.getByTestId('r4-back')).toBeTruthy();
    expect(document.querySelector('nav.r4-tabs')).not.toBeNull();
  });
  it('ev-ended keeps the Fridays / Sundays chips beside the Finished block; ev-paused ends with Past parties', async () => {
    at('ev-ended');
    await screen.findByTestId('r4me-finished');
    expect(screen.getAllByTestId('r4me-chip').map((b) => b.textContent)).toEqual(['Fridays', 'Sundays']);
    cleanup();
    at('ev-paused');
    await screen.findByTestId('r4-events-past-toggle');
  });
  it('seeds the night: programme, Guests and raffle tiles, the organiser page name and the Not claimed tag', async () => {
    at('ev-night');
    await screen.findByText('Beginners class');
    expect(await screen.findByText('Not claimed')).toBeTruthy();
    expect((await screen.findByTestId('hub-guest')).textContent).toContain('4');
    expect((await screen.findByTestId('hub-raffle')).textContent).toBe('OnRaffle');
    expect((await screen.findByTestId('hub-sold')).textContent).toContain('12');
    cleanup();
    at('ev-one-night');
    expect(await screen.findByText('Latin Nights London')).toBeTruthy();
    expect(screen.getByText('Bachata, Sensual')).toBeTruthy();
  });
});
