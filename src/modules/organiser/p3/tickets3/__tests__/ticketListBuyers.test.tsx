// @vitest-environment jsdom
// Organiser app, job D (review F5): "Orders and all ticket settings" lets the owner see who bought while the event is live.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ life: 'live', role: 'owner' as string | null }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: h.role ? { organisers: [{ id: 'o1', role: h.role, series: [{ id: 's1' }] }] } : undefined }) }));
vi.mock('../../tickets/data', async (orig) => {
  const r = await orig<typeof import('../../tickets/data')>();
  const read = { data: [], isSuccess: true, isError: false, refetch: () => {} };
  return { ...r, useSeriesTypes: () => read, useSummary: () => ({ data: undefined }), useManagedTypes: () => ({ data: undefined }) };
});
vi.mock('../../screens/EventPage', () => ({
  WorkspaceGate: ({ children }: { children: (w: unknown) => ReactNode }) => <>{children({ series: { id: 's1', name: 'Ritmo', lifecycle_status: h.life, version: 1 }, dates: [], organiserIds: ['o1'] })}</>,
}));
vi.mock('../../tickets/TicketsEntry', () => ({ TicketsEntry: ({ startOn }: { startOn?: string }) => <p data-testid="entry">{startOn}</p> }));
vi.mock('@/modules/organiser/p3/v2/WeekShell', () => ({ WeekShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
import { TicketList } from '../TicketList';

beforeEach(() => { h.life = 'live'; h.role = 'owner'; });
afterEach(cleanup);
const mount = () => render(<MemoryRouter><TicketList /></MemoryRouter>);

it('owner, live event: See who bought opens the orders', async () => {
  mount();
  fireEvent.click(screen.getByTestId('tix3-see-buyers'));
  expect((await screen.findByTestId('entry')).textContent).toBe('orders');
});
it.each([['manager', 'live'], ['contributor', 'live'], [null, 'live'], ['owner', 'draft']])('%s, %s: no button', (role, life) => {
  h.role = role; h.life = life;
  mount();
  expect(screen.queryByTestId('tix3-see-buyers')).toBeNull();
});
