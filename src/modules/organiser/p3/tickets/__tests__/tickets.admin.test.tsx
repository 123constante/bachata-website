// @vitest-environment jsdom
// Admin editor job 1: the tickets screen treats an admin as the owner, on an event they do not run and as a manager of it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { SHAPES, home, org, series } from './fixtures';
import { dataMock, load, ok, q, show } from './harness';

const h = vi.hoisted(() => ({ admin: true, reads: [] as unknown[] }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-27' }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false }) }));
vi.mock('../data', (orig) => dataMock(orig as never));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'o9', name: 'Their page', avatarUrl: null }] }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), useEventWorkspace: (id?: string) => { h.reads.push(id); return id ? { isPending: false, data: { series: { id, name: 'Mondays', slug: null, format: 'recurring', lifecycle_status: 'live' }, organiserIds: ['o9'], dates: [] } } : { isPending: true, data: undefined }; } }));
import { TicketsEntry } from '../TicketsEntry';

const sid = series({}).id;
const refundButtons = () => screen.queryAllByRole('button', { name: /refund/i });
const openOrders = () => { const all = screen.queryByTestId('tix-see-all'); if (all) fireEvent.click(all); };
beforeEach(() => { h.admin = true; h.reads = []; });
afterEach(cleanup);

describe('an admin is the owner here', () => {
  it('on an event they do not run: money and refunds', async () => {
    load(SHAPES.selling);
    q.home = ok(home(org({ id: 'mine' }, series({ id: 'other' }))));
    show(<TicketsEntry seriesId={sid} />);
    await screen.findByTestId('tix-see-all').catch(() => undefined);
    openOrders();
    expect(q.moneyOrdersFired).toBe(true);
    expect(refundButtons().length).toBeGreaterThan(0);
    expect(h.reads).toContain(sid);
  });
  it('as a manager of the page: money and refunds, no extra event read', () => {
    load({ ...SHAPES.selling, role: 'manager' });
    show(<TicketsEntry seriesId={sid} />);
    openOrders();
    expect(q.moneyOrdersFired).toBe(true);
    expect(refundButtons().length).toBeGreaterThan(0);
    expect(h.reads.every((x) => x === undefined)).toBe(true);
  });
});

describe('not an admin, as today', () => {
  it('a manager sees counts and no refund button', () => {
    h.admin = false;
    load({ ...SHAPES.selling, role: 'manager' });
    show(<TicketsEntry seriesId={sid} />);
    openOrders();
    expect(q.moneyOrdersFired).toBe(false);
    expect(refundButtons()).toEqual([]);
  });
  it('someone with no role on the event gets nothing', () => {
    h.admin = false;
    load(SHAPES.selling);
    q.home = ok(home(org({ id: 'mine' }, series({ id: 'other' }))));
    show(<TicketsEntry seriesId={sid} />);
    expect(document.body.textContent).toBe('');
  });
});
