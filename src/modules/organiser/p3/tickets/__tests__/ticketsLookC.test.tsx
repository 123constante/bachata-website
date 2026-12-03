// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { flags } from '@/lib/featureFlags';
import { SHAPES, order, type Shape } from './fixtures';
import { dataMock, load, show } from './harness';

/*
 * Organiser look, group 5 part C (brief organiser-look-tickets-c): the ticket sheets carry `tix-look`
 * only when flags.organiserLookTickets is on. Flag off = today's markup, byte for byte.
 */

vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-10-27' }));
vi.mock('../data', (orig) => dataMock(orig as never));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const api = vi.hoisted(() => ({ setTicketStatus: vi.fn(), upsertTicketType: vi.fn(), refundOrder: vi.fn() }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), ...api }));
const door = vi.hoisted(() => ({ fetchDoorList: vi.fn() }));
vi.mock('../../door/data', async (orig) => ({ ...(await orig<typeof import('../../door/data')>()), ...door }));

import { TicketsEntry } from '../TicketsEntry';

const f = flags as unknown as Record<string, boolean>;
beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  door.fetchDoorList.mockReset().mockRejectedValue(new Error('door down'));
});
afterEach(() => {
  cleanup();
  f.organiserLookTickets = false;
});

const ORDERS = {
  paid: order('op', 't-sell'),
  part: order('opart', 't-sell', { refundedPence: 1700 }),
  refunded: order('oref', 't-sell', { status: 'refunded', refundedPence: 2500 }),
};
const withOrders = (orders: Shape['orders']): Shape => ({ ...SHAPES.selling, orders });
const ordersSheet = () => show(<TicketsEntry seriesId="ser-1" startOn="orders" onOrdersClose={() => {}} />);
const refundFor = (id: string) => fireEvent.click(within(screen.getByTestId(`tix-order-${id}`)).getByTestId('tix-refund'));
const norm = (h: string) => h.replace(/:r[0-9a-z]+:/g, ':r:');
const panels = () => Array.from(document.querySelectorAll<HTMLElement>('.p3-sheet'));

const FACES: Array<[string, () => void]> = [
  ['orders, empty', () => { load(withOrders([])); ordersSheet(); }],
  ['orders, with buyers', () => { load(withOrders(Object.values(ORDERS))); ordersSheet(); }],
  ['refund, full', () => { load(withOrders(Object.values(ORDERS))); ordersSheet(); refundFor('op'); }],
  ['refund, partial mode', () => { load(withOrders(Object.values(ORDERS))); ordersSheet(); refundFor('op'); fireEvent.click(screen.getByTestId('tix-refund-part')); }],
  ['refund, already part refunded', () => { load(withOrders(Object.values(ORDERS))); ordersSheet(); refundFor('opart'); }],
  ['refund, error', async () => {
    api.refundOrder.mockResolvedValue({ kind: 'failed', reason: 'internal_error' });
    load(withOrders(Object.values(ORDERS)));
    ordersSheet();
    refundFor('op');
    fireEvent.click(screen.getByTestId('tix-refund-confirm'));
    await screen.findByTestId('tix-refund-note');
    await screen.findByTestId('tix-report');
  }],
];

describe.each(FACES)('face: %s', (_name, setup) => {
  it('flag on: every sheet panel carries tix-look', async () => {
    f.organiserLookTickets = true;
    await setup();
    expect(panels().length).toBeGreaterThan(0);
    for (const p of panels()) expect(p.classList.contains('tix-look')).toBe(true);
  });
  it('flag off: no tix-look anywhere, panel classes exactly as today', async () => {
    f.organiserLookTickets = false;
    await setup();
    expect(document.querySelector('.tix-look')).toBeNull();
    for (const p of panels()) expect(['p3-sheet', 'p3-sheet p3-sheet-full']).toContain(p.className);
  });
  it('flag on differs from flag off by the tix-look class alone', async () => {
    f.organiserLookTickets = false;
    await setup();
    const off = norm(document.body.innerHTML);
    cleanup();
    f.organiserLookTickets = true;
    await setup();
    expect(norm(document.body.innerHTML).replace(/ class="tix-look-page"/g, '').replace(/ tix-look-page/g, '').replace(/ tix-look/g, '').replace(/ class=""/g, '')).toBe(off);
  });
});

describe('sales report face', () => {
  it('sits inside the orders sheet and so inherits the look', async () => {
    f.organiserLookTickets = true;
    load(withOrders(Object.values(ORDERS)));
    ordersSheet();
    const rep = await screen.findByTestId('tix-report');
    expect(rep.closest('.tix-look')).not.toBeNull();
  });
});

describe('look.css source', () => {
  const css = readFileSync(resolve(__dirname, '../look.css'), 'utf8');
  it('never the old accent and no important flags', () => {
    expect(css).not.toMatch(/#C2410C/i);
    expect(css).not.toMatch(/!important/);
  });
  it('every selector is under .tix-look', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
    for (const sel of rules.flatMap((r) => r.split(','))) expect(sel.trim().startsWith('.tix-look')).toBe(true);
  });
  it('red text only on the row Refund button; other small and danger buttons stay quiet', () => {
    expect(css).toMatch(/\.p3-btn-sm \{[^}]*color: #1d0a03/);
    expect(css).toMatch(/\.p3-btn-sm\[data-testid="tix-refund"\] \{[^}]*color: #9a1c1c/);
    expect(css).toMatch(/\.p3-btn-danger, [^{]*\.r4-btn-danger \{[^}]*background: #ffffff/);
    expect(css).toMatch(/\[data-testid="tix-refund-confirm"\][^{]*\{[^}]*background: #f0703a/);
  });
});
