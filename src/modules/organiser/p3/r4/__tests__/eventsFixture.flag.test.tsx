// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const f = vi.hoisted(() => ({ organiserMatchFixtures: false, organiserMatchFinishedPopup: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchFixtures' ? f.organiserMatchFixtures : k === 'organiserMatchFinishedPopup' ? f.organiserMatchFinishedPopup : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
import P3Routes from '../../shell/P3Routes';
import { EVENTS_FIXTURE_CASES } from '../__fixtures__/eventsFixture';

const at = (path: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); f.organiserMatchFixtures = false; f.organiserMatchFinishedPopup = false; });

const TEXT: Record<string, string[]> = {
  usual: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Live', 'Share', 'Edit every Friday', 'Or one event', 'Next party', 'Christmas Social', 'Past parties'],
  rooms: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Edit every Friday', 'Next party', 'Christmas Social', 'Past parties'],
  gap: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Edit every Friday', 'Next party', 'Christmas Social', 'Past parties'],
  one: ['My events', 'Winter social', 'Live', 'Share', 'Sat 19 Dec', 'Past parties'],
  draftevent: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Draft', 'Put it live', 'Edit every Friday', 'Or one event', 'Next party', 'Christmas Social'],
  'home-empty': ['My events', 'No events yet.', '+ New event'],
  offcal: ['My events', 'Fridays', 'Sundays', 'Bachata Fridays', 'Finished', 'This event has finished', 'Close', 'See your events', 'OK'],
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
  it('offcal: the pop-up over My events; Close/OK leave it', async () => {
    f.organiserMatchFixtures = true;
    const { unmount } = at('/account/p3/fixture/events?case=offcal');
    await screen.findByTestId('p3-finished-popup');
    expect(screen.getByRole('dialog').textContent).toContain('This event has finished and is no longer on the calendar. Ask the Bachata Calendar team if it should come back.');
    expect(screen.getByText('Close')).toBeTruthy();
    expect(screen.getByText('See your events').getAttribute('href')).toBe('/account/p3/events');
    expect(document.querySelector('[data-testid="p3-event-archived"]')).toBeNull();
    fireEvent.click(screen.getByTestId('p3-finished-ok'));
    await waitFor(() => expect(document.querySelector('[data-testid="p3-finished-popup"]')).toBeNull());
    unmount();
  });
});
