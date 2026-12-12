// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const f = vi.hoisted(() => ({ organiserMatchFixtures: false, organiserMatchFinishedPopup: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserLookEvents', 'organiserMatchMyEvents', 'organiserGuardsB', 'organiserDraftV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchFixtures' ? f.organiserMatchFixtures : k === 'organiserMatchFinishedPopup' ? f.organiserMatchFinishedPopup : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
import P3Routes from '../../shell/P3Routes';
import { EVENTS_FIXTURE_CASES, eventsFixtureClient, EVENTS_FIXTURE_SPECS } from '../__fixtures__/eventsFixture';
import { R4Shell } from '../R4Shell';
import { organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { FinishedPopup } from '../../screens/FinishedPopup';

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
  it('offcal: the page behind is the frame (two chips, Fridays pressed, Finished, no share/edit-all/dates, Christmas Social tile)', async () => {
    f.organiserMatchFixtures = true;
    at('/account/p3/fixture/events?case=offcal');
    await screen.findByTestId('p3-finished-popup');
    const chips = screen.getAllByTestId('r4me-chip');
    expect(chips.map((x) => x.textContent)).toEqual(['Fridays', 'Sundays']);
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(chips[1].getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('r4-event-pill').textContent).toBe('Finished');
    expect(screen.queryByTestId('r4me-share')).toBeNull();
    expect(screen.queryByTestId('r4me-edit-all')).toBeNull();
    expect(screen.queryByTestId('r4me-dates')).toBeNull();
    expect(screen.queryByText('Or one event')).toBeNull();
    const tiles = screen.getAllByTestId('r4me-tile');
    expect(tiles).toHaveLength(1);
    expect(tiles[0].textContent).toContain('Sat19Dec');
    expect(tiles[0].textContent).toContain('Christmas Social');
  });
  it('flag-off popup path: an ended series is never a chip in plain My events', async () => {
    f.organiserMatchFixtures = true;
    at('/account/p3/fixture/events?case=usual');
    await screen.findByTestId('r4-events');
    expect(screen.getAllByTestId('r4me-chip').map((x) => x.textContent)).toEqual(['Fridays', 'Sundays']);
  });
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
  const realRoute = (entries: string[], index?: number) => {
    const Back = () => { const n = useNavigate(); return <button type="button" data-testid="back" onClick={() => n(-1)}>back</button>; };
    return render(
      <QueryClientProvider client={eventsFixtureClient(EVENTS_FIXTURE_SPECS.offcal)}>
        <MemoryRouter initialEntries={entries} initialIndex={index}>
          <Back />
          <Routes>
            <Route element={<R4Shell />}>
              <Route path="/account/p3/events/:seriesId" element={<FinishedPopup />} />
              <Route path="*" element={<p data-testid="plain-events">events</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };
  it('real route shape (:seriesId): Fridays chip pressed, Finished pill, page behind is inert', async () => {
    realRoute(['/account/p3/events/fx-bf']);
    await screen.findByTestId('p3-finished-popup');
    const chips = screen.getAllByTestId('r4me-chip');
    expect(chips[0].textContent).toBe('Fridays');
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('r4-event-pill').textContent).toBe('Finished');
    const behind = screen.getByTestId('p3-finished-behind');
    expect(behind.hasAttribute('inert')).toBe(true);
    expect(behind.getAttribute('aria-hidden')).toBe('true');
  });
  it('archived series that Home does not return: chip built from the loaded workspace series (pressed, Finished pill, no dates)', async () => {
    const qc = eventsFixtureClient(EVENTS_FIXTURE_SPECS.offcal);
    expect(JSON.stringify(qc.getQueryData(organiserHomeQueryKey(undefined)))).not.toContain('fx-bf');
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/account/p3/events/fx-bf']}>
          <Routes><Route element={<R4Shell />}><Route path="/account/p3/events/:seriesId" element={<FinishedPopup />} /></Route></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByTestId('p3-finished-popup');
    const chip = screen.getAllByTestId('r4me-chip')[0];
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(chip.textContent).toBe('Fridays');
    expect(screen.getByTestId('r4-event-pill').textContent).toBe('Finished');
    expect(screen.queryByTestId('r4me-share')).toBeNull();
    expect(screen.queryByTestId('r4me-edit-all')).toBeNull();
    expect(document.body.textContent).not.toContain('undefined');
  });
  it('See your events replaces history: Back does not reopen the pop-up', async () => {
    realRoute(['/account/p3/events', '/account/p3/events/fx-bf'], 1);
    await screen.findByTestId('p3-finished-popup');
    fireEvent.click(screen.getByTestId('p3-finished-see'));
    await screen.findByTestId('plain-events');
    fireEvent.click(screen.getByTestId('back'));
    await screen.findByTestId('plain-events');
    expect(screen.queryByTestId('p3-finished-popup')).toBeNull();
  });
});
