// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<object>()), flags: new Proxy({}, { get: (_t, k) => (k === 'organiserMatchEventPage' ? h.on : false) }) }));

import { TicketListView } from '../TicketList';
import { story } from '../../events/raffle/raffleModel';

afterEach(cleanup);
const ready = { kind: 'ready' as const, rows: [] };
const view = (p: object) => render(<MemoryRouter><TicketListView seriesName="S" backTo="/" state={ready} {...p} /></MemoryRouter>);

describe.each([true, false])('flag %s', (on) => {
  it('1 event over: hint and See who bought', () => {
    h.on = on;
    view(on ? { readOnly: true, hint: 'This event is over, so its tickets cannot be changed.', onSeeBuyers: () => {} } : { readOnly: true });
    expect(!!screen.queryByText('This event is over, so its tickets cannot be changed.')).toBe(on);
    expect(!!screen.queryByTestId('tix3-see-buyers')).toBe(on);
    expect(screen.queryByTestId('tix3-add')).toBeNull();
  });
  it('2 all cancelled: hint, no Add', () => {
    h.on = on;
    view(on ? { hint: 'Every date is cancelled, so these tickets are not on sale.', allCancelled: true } : {});
    expect(!!screen.queryByText('Every date is cancelled, so these tickets are not on sale.')).toBe(on);
    expect(!!screen.queryByTestId('tix3-add')).toBe(!on);
  });
  it('3 raffle cancelled body', () => {
    h.on = on;
    const s = story({ chip: 'cancelled', entries: 0 } as never);
    expect(s.title).toBe('No raffle');
    expect(s.body).toBe(on ? 'This date is cancelled, so it has no raffle.' : 'This night is cancelled, so it has no raffle.');
  });
});
