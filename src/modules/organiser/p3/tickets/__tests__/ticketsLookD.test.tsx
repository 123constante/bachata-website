// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { flags } from '@/lib/featureFlags';
import type { PromoCode } from '../promo/promoModel';
import type { ManagedType } from '../../../tickets/priceSteps';

/*
 * Organiser look, group 5 part D (brief organiser-look-tickets-d): price steps, promo section and the editor
 * Tickets tab carry the look scope class only when flags.organiserLookTickets is on. Flag off = today's markup.
 * Money screen: look only, so these assert classes and CSS, never numbers or commands.
 */

const api = vi.hoisted(() => ({ list: null as unknown }));
vi.mock('../promo/promoApi', async (orig) => ({
  ...(await orig<typeof import('../promo/promoApi')>()),
  usePromoCodes: () => api.list,
  createPromo: vi.fn(),
  updatePromo: vi.fn(),
}));

import PromoSection from '../promo/PromoSection';
import { PriceSteps } from '../PriceSteps';
import { TicketsView, type TicketRow } from '../../v2/TicketsV2';

const f = flags as unknown as Record<string, boolean>;
afterEach(() => {
  cleanup();
  f.organiserLookTickets = false;
});

const ok = <T,>(data: T) => ({ isPending: false, isError: false, isSuccess: true, data, refetch: vi.fn() });
const promo = (id: string): PromoCode => ({ id, code: `C${id}`, kind: 'percent', value: 10, maxUses: null, usedCount: 0, expiresAt: null, active: true, createdAt: '2026-11-01T10:00:00Z', paidOrders: 0 });
const norm = (h: string) => h.replace(/:r[0-9a-z]+:/g, ':r:');
const wrap = (n: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>{n}</MemoryRouter></QueryClientProvider>
);

const row = (over: Partial<ManagedType> = {}): ManagedType => ({ id: 't1', basePricePence: 1200, effectivePricePence: 1200, hasOrders: false, hasPriceSteps: false, steps: [], ...over });
const stepsFace = (over: { row?: ManagedType; loading?: boolean; failed?: boolean }) => (
  wrap(<PriceSteps seriesId="s1" row={over.row} loading={!!over.loading} failed={!!over.failed} onRetry={() => {}} hasOrders={false} />)
);
const tk = (id: string, over: Partial<TicketRow> = {}): TicketRow => ({ id, name: `Ticket ${id}`, line: '£8', sold: 0, pence: 0, qty: 50, perDate: [], ...over });
const view = (tickets: TicketRow[], mode: 'here' | 'door' | 'link' | 'none' = 'here') => (
  <MemoryRouter>
    <TicketsView name="Thursdays" oneOff={true} day="Thursday" backTo="/x" stripe={true} mode={mode as never} tickets={tickets} dates={[]} doorPrice={null} link={null} />
  </MemoryRouter>
);

const FACES: Array<[string, () => React.ReactElement, string]> = [
  ['steps, loading', () => stepsFace({ loading: true }), '[data-testid="tix-steps"]'],
  ['steps, failed', () => stepsFace({ failed: true }), '[data-testid="tix-steps"]'],
  ['steps, standard (none)', () => stepsFace({ row: row() }), '[data-testid="tix-steps"]'],
  ['steps, early bird', () => stepsFace({ row: row({ earlyPricePence: 800, earlyCapacity: 20, earlyTaken: 3, earlyLeft: 17, earlyOpen: true, regularPricePence: 1200 }) }), '[data-testid="tix-steps"]'],
  ['steps, door (free)', () => stepsFace({ row: row({ basePricePence: 0, effectivePricePence: 0 }) }), '[data-testid="tix-steps"]'],
  ['promo, none', () => { api.list = ok({ ok: true, reason: null, rows: [] }); return wrap(<PromoSection organiserId="o1" seriesId="s1" onSay={() => {}} onAlert={() => {}} />); }, '[data-testid="promo-section"]'],
  ['promo, list', () => { api.list = ok({ ok: true, reason: null, rows: [promo('a'), promo('b')] }); return wrap(<PromoSection organiserId="o1" seriesId="s1" onSay={() => {}} onAlert={() => {}} />); }, '[data-testid="promo-section"]'],
  ['promo, error', () => { api.list = { isPending: false, isError: true, isSuccess: false, data: undefined, refetch: vi.fn() }; return wrap(<PromoSection organiserId="o1" seriesId="s1" onSay={() => {}} onAlert={() => {}} />); }, '[data-testid="promo-section"]'],
  ['tickets tab, none', () => view([]), '[data-testid="tickets-v2"]'],
  ['tickets tab, batches', () => view([tk('a'), tk('b', { sold: 12, pence: 14400 })]), '[data-testid="tickets-v2"]'],
  ['tickets tab, sold out', () => view([tk('a', { sold: 50, pence: 40000 })]), '[data-testid="tickets-v2"]'],
  ['tickets tab, draft (no mode)', () => view([], 'none'), '[data-testid="tickets-v2"]'],
];

describe.each(FACES)('face: %s', (_n, make, sel) => {
  it('flag on: scope present', () => {
    f.organiserLookTickets = true;
    const { container } = render(make());
    const el = container.querySelector(sel);
    expect(el).not.toBeNull();
    expect(el!.classList.contains('tix-look-page')).toBe(true);
  });
  it('flag off: no scope class anywhere, markup identical to a second flag-off render', () => {
    f.organiserLookTickets = false;
    const a = render(make());
    expect(a.container.querySelector('.tix-look-page')).toBeNull();
    const html = norm(a.container.innerHTML);
    cleanup();
    const b = render(make());
    expect(norm(b.container.innerHTML)).toBe(html);
  });
  it('flag on only adds the scope class: stripped, markup equals flag off', () => {
    f.organiserLookTickets = false;
    const off = norm(render(make()).container.innerHTML);
    cleanup();
    f.organiserLookTickets = true;
    const on = norm(render(make()).container.innerHTML).replace(/ tix-look-page/g, '').replace(/class="tix-look-page"/g, '');
    const tidy = (h: string) => h.replace(/ class=""/g, '').replace(/<(\w+)\s{2,}/g, '<$1 ');
    expect(tidy(on)).toBe(tidy(off));
  });
});

describe('CSS', () => {
  const css = readFileSync(resolve(__dirname, '../look.css'), 'utf8');
  it('has the page rules, scoped, no old accent, no important', () => {
    expect(css).toContain('.tix-look-page');
    expect(css.toLowerCase()).not.toContain('c2410c');
    expect(css).not.toContain('!important');
    for (const line of css.split('\n')) {
      const sel = line.split('{')[0].trim();
      if (sel && !sel.startsWith('/*') && !sel.startsWith('*') && line.includes('{')) expect(sel).toMatch(/\.tix-look/);
    }
  });
});
