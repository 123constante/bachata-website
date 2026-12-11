// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const f = vi.hoisted(() => ({ organiserMatchFixtures: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchFixtures' ? f.organiserMatchFixtures : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
import P3Routes from '../../shell/P3Routes';
import { EVENTS_FIXTURE_CASES } from '../__fixtures__/eventsFixture';

const at = (path: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); f.organiserMatchFixtures = false; });

const TEXT: Record<string, string[]> = {
  usual: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Live', 'Share', 'Edit every Friday', 'Or one event', 'Next party', 'Christmas Social', 'Past parties'],
  rooms: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Edit every Friday', 'Next party', 'Christmas Social', 'Past parties'],
  gap: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Edit every Friday', 'Next party', 'Christmas Social', 'Past parties'],
  one: ['My events', 'Winter social', 'Live', 'Share', 'Sat 19 Dec', 'Past parties'],
  draftevent: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Draft', 'Put it live', 'Edit every Friday', 'Or one event', 'Next party', 'Christmas Social'],
  'home-empty': ['My events', 'No events yet.', '+ New event'],
};

describe('organiserMatchFixtures: My events', () => {
  it('flag off: the route does not exist', () => {
    at('/account/p3/fixture/events?case=usual');
    expect(screen.queryByText('Bachata Fridays')).toBeNull();
    expect(document.querySelector('[data-testid="r4-shell"]')).toBeNull();
  });
  it('flag on: ?case=usual shows "My events" and "Bachata Fridays"', async () => {
    f.organiserMatchFixtures = true;
    at('/account/p3/fixture/events?case=usual');
    expect((await screen.findAllByText('My events')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Bachata Fridays')).length).toBeGreaterThan(0);
  });
  for (const c of EVENTS_FIXTURE_CASES) {
    it(`case ${c} renders its spec text`, async () => {
      f.organiserMatchFixtures = true;
      at(`/account/p3/fixture/events?case=${c}`);
      await screen.findByTestId('r4-events');
      for (const t of TEXT[c]) await waitFor(() => expect(screen.getAllByText(t, { exact: false }).length).toBeGreaterThan(0));
    });
  }
});
