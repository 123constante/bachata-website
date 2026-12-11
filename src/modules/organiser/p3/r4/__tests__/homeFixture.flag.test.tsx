// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const f = vi.hoisted(() => ({ organiserMatchFixtures: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserTicketing', 'organiserHomeV2', 'organiserMatchHome', 'organiserClassInvites', 'stripeNudgeV2', 'organiserGuardsB', 'organiserDraftV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchFixtures' ? f.organiserMatchFixtures : on.has(String(k)) ? true : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../onboarding/GateHost', () => ({ GateHost: () => null }));
import P3Routes from '../../shell/P3Routes';
import { HOME_FIXTURE_CASES } from '../__fixtures__/homeFixture';

const at = (path: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><P3Routes /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); f.organiserMatchFixtures = false; });

const TEXT: Record<string, string[]> = {
  tonight: ['Scan tickets at the door', '9 of 12 are in.', 'Open door scanner', 'See who is in'],
  after: ['Send the next one to your group chats', '9 came in. 12 tickets sold.', 'Share your next event'],
  salesoff: ['Turn on ticket sales', 'Sales off'],
  draftnight: ['Put it live to sell tickets', 'Dancers can’t see it yet.', 'Put it live', 'Drafts', 'Spring salsa social', 'Not live yet · Sat 12 Dec', 'Untitled event', 'Bachata workshop', 'See all drafts (4)', '2 things waiting for you'],
  draftphoto: ['Put it live to sell tickets', 'Add a cover photo first.', 'Add a cover photo'],
  sthalf: ['Nearly there: 1 of 3 done', 'Finish setting up'],
  stcheck: ['Stripe is checking your details', 'This can take a few minutes.', 'Check again'],
  stmore: ['Stripe needs more from you', 'Tickets still sell. Give Stripe what it asks for.', 'Open Stripe'],
  stpay: ['Money is not reaching your bank', 'Tickets still sell. Stripe is not paying out yet.', 'Open Stripe'],
};

describe('organiserMatchFixtures', () => {
  it('flag off: the route does not exist', () => {
    at('/account/p3/fixture/home?case=tonight');
    expect(screen.queryByText('Scan tickets at the door')).toBeNull();
    expect(document.querySelector('[data-testid="r4-shell"]')).toBeNull();
  });
  it('flag on: ?case=tonight shows the scan card and "9 of 12 are in."', async () => {
    f.organiserMatchFixtures = true;
    at('/account/p3/fixture/home?case=tonight');
    expect(await screen.findByText('Scan tickets at the door')).toBeTruthy();
    expect(await screen.findByText('9 of 12 are in.')).toBeTruthy();
  });
  for (const c of HOME_FIXTURE_CASES) {
    it(`case ${c} renders its spec text`, async () => {
      f.organiserMatchFixtures = true;
      at(`/account/p3/fixture/home?case=${c}`);
      await screen.findByTestId('r4-home-card'); 
      for (const t of TEXT[c]) await waitFor(() => expect(screen.getAllByText(t, { exact: false }).length).toBeGreaterThan(0));
      await waitFor(() => expect(screen.getByText('Marco hasn\u2019t joined yet')).toBeTruthy());
      expect(screen.getByText('Teaching Beginners class at Bachata Fridays on Fri 11 Dec.')).toBeTruthy();
      expect(screen.getByText('Teaching Improvers class at Bachata Fridays on Fri 11 Dec. Their link has expired.')).toBeTruthy();
      expect(screen.queryByText('Needs a place before it can go live.')).toBeNull();
      expect(screen.queryByText('No name yet')).toBeNull();
      expect(screen.getByText('answers left')).toBeTruthy();
    });
  }
});
