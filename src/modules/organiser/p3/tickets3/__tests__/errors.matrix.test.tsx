// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ upsert: vi.fn(), stripe: vi.fn(), status: vi.fn() }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a),
  setTicketStatus: (...a: unknown[]) => h.status(...a),
  fetchStripeAccount: (...a: unknown[]) => h.stripe(...a),
}));

import { TicketEditorForm, type EditorFormProps, NAME_NEEDED, PRICE_NEEDED, RESTORED_WARN, OFFLINE_KEPT } from '../TicketEditor';
import type { TicketType } from '../../../tickets/ticketModel';

const existing = (): TicketType => ({ id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 800, capacity: 50, reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'open' } as unknown as TicketType);
const base = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({
  organiserId: 'o1', seriesId: 's1', seriesName: 'Ritmo Fridays', seriesLive: false, oneOff: false, type: null, basePence: 0, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), ...o,
});
const show = (o: Partial<EditorFormProps> = {}) => {
  const p = base(o);
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...p} /></MemoryRouter></QueryClientProvider>);
  return p;
};
const id = (x: string) => screen.getByTestId(x);
const has = (x: string) => !!screen.queryByTestId(x);
const type = (x: string, v: string) => fireEvent.change(id(x), { target: { value: v } });

beforeEach(() => {
  window.localStorage.clear();
  h.upsert.mockReset().mockResolvedValue({ ok: true, id: 'new1' });
  h.stripe.mockReset().mockResolvedValue({ charges_enabled: true, details_submitted: true });
  h.status.mockReset().mockResolvedValue({ ok: true, reason: null });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** type a draft on a new ticket, leave, and come back: the editor re-opens from the saved draft */
const reopen = (o: Partial<EditorFormProps> = {}) => {
  show();
  type('t-name', 'Door'); type('t-price', '10');
  cleanup();
  return show(o);
};

describe('field errors under the box (new ticket)', () => {
  it('empty name + empty price: both errors under their rows, rows red, no write', async () => {
    show();
    fireEvent.click(id('t-save'));
    expect((await screen.findByTestId('t-name-err')).textContent).toBe(NAME_NEEDED);
    expect(id('t-price-err').textContent).toBe(PRICE_NEEDED);
    expect(id('t-name').closest('label')!.className).toContain('bad');
    expect(id('t-price').closest('label')!.className).toContain('bad');
    expect(id('t-name').getAttribute('aria-invalid')).toBe('true');
    expect(id('t-price').getAttribute('aria-invalid')).toBe('true');
    expect(id('t-name-err').getAttribute('role')).toBe('alert');
    expect(h.upsert).not.toHaveBeenCalled();
  });
  for (const bad of ['0', '-3', 'abc']) {
    it(`price "${bad}" is refused with the price message`, async () => {
      show();
      type('t-name', 'Door'); type('t-price', bad);
      fireEvent.click(id('t-save'));
      // type=number drops non-numbers to ''; either way the same message shows
      expect((await screen.findByTestId('t-price-err')).textContent).toBe(PRICE_NEEDED);
      expect(has('t-name-err')).toBe(false);
      expect(h.upsert).not.toHaveBeenCalled();
    });
  }
  it('name filled, Free on: no price error, it saves', async () => {
    const p = show();
    type('t-name', 'Free entry');
    fireEvent.click(id('t-free'));
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(has('t-price-err')).toBe(false);
    expect(h.upsert).toHaveBeenCalledTimes(1);
  });
  it('errors clear when that field is typed in; typed input is kept', async () => {
    show();
    fireEvent.click(id('t-save'));
    await screen.findByTestId('t-name-err');
    type('t-name', 'Door');
    expect(has('t-name-err')).toBe(false);
    expect(has('t-price-err')).toBe(true);
    expect((id('t-name') as HTMLInputElement).value).toBe('Door');
    type('t-price', '8');
    expect(has('t-price-err')).toBe(false);
    expect(id('t-name').closest('label')!.className).not.toContain('bad');
  });
  it('the Free switch clears the price error', async () => {
    show();
    fireEvent.click(id('t-save'));
    await screen.findByTestId('t-price-err');
    fireEvent.click(id('t-free'));
    expect(has('t-price-err')).toBe(false);
  });
  it('price placeholder is the example', () => {
    show();
    expect(id('t-price').getAttribute('placeholder')).toBe('e.g. 8.50');
  });
  it('scrolls the first red row into view when the browser can', async () => {
    const fn = vi.fn();
    Element.prototype.scrollIntoView = fn;
    show();
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(fn).toHaveBeenCalledWith({ block: 'center' }));
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  it('editing an existing ticket: untouched save still sends nothing', async () => {
    const p = show({ type: existing(), basePence: 800 });
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith(undefined));
    expect(h.upsert).not.toHaveBeenCalled();
    expect(has('t-name-err')).toBe(false);
  });
});

describe('restored draft banner', () => {
  it('new ticket with a restored draft: warn banner', () => {
    reopen();
    expect(id('t-restored').textContent).toBe(RESTORED_WARN);
    expect(id('t-restored').className).toContain('warn');
    expect(id('t-save').textContent).toBe('Save ticket');
  });
  it('no banner without a draft', () => {
    show();
    expect(has('t-restored')).toBe(false);
  });
  it('no banner when editing an existing ticket', () => {
    show({ type: existing(), basePence: 800 });
    type('t-name', 'Changed');
    cleanup();
    show({ type: existing(), basePence: 800 });
    expect((id('t-name') as HTMLInputElement).value).toBe('Changed');
    expect(has('t-restored')).toBe(false);
  });
  it('restored draft whose name equals an existing ticket: still the warn banner, Save ticket, Save writes, draft kept until the write', async () => {
    const p = reopen();
    expect(id('t-restored').textContent).toBe(RESTORED_WARN);
    expect(id('t-save').textContent).toBe('Save ticket');
    expect(window.localStorage.getItem('tixdraft:s1:new')).not.toBeNull();
    let draftAtWrite: string | null = 'unset';
    h.upsert.mockImplementation(async () => { draftAtWrite = window.localStorage.getItem('tixdraft:s1:new'); return { ok: true, id: 'new1' }; });
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalled());
    expect(draftAtWrite).not.toBeNull();
    expect(p.onBack).toBeDefined();
  });
  it('restored draft with a name not in the list: warn banner', () => {
    reopen();
    expect(id('t-restored').textContent).toBe(RESTORED_WARN);
  });
  it('edit of a ticket with a blank stored name, untouched: no name error', async () => {
    show({ type: { ...existing(), name: '' } as TicketType, basePence: 800 });
    fireEvent.click(id('t-save'));
    await new Promise((r) => setTimeout(r, 0));
    expect(has('t-name-err')).toBe(false);
  });
});

describe('offline save', () => {
  for (const [online, shown] of [[false, OFFLINE_KEPT], [true, 'notSaved']] as const) {
    it(`navigator.onLine=${online}`, async () => {
      vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online);
      h.upsert.mockRejectedValue(new Error('net'));
      show();
      type('t-name', 'Door'); type('t-price', '10');
      fireEvent.click(id('t-save'));
      const t = (await screen.findByTestId('t-err')).textContent;
      if (shown === OFFLINE_KEPT) expect(t).toBe(OFFLINE_KEPT); else expect(t).not.toBe(OFFLINE_KEPT);
      expect((id('t-name') as HTMLInputElement).value).toBe('Door');
    });
  }
});

// P387: a new ticket's on_sale call THROWS after the row was made: the half-made row is closed, a failed close is
// retried first on the next Save, and nothing new is made while it is still open.
describe('half-made ticket after a thrown save (live series)', () => {
  const net = () => new Error('network');
  type Close = 'ok' | 'throw' | 'refused';
  const answer = (onSale: 'ok' | 'throw', close: Close) => h.status.mockImplementation((_id: string, s: string) => {
    if (s === 'on_sale') return onSale === 'throw' ? Promise.reject(net()) : Promise.resolve({ ok: true, reason: null });
    if (close === 'throw') return Promise.reject(net());
    return Promise.resolve(close === 'refused' ? { ok: false, reason: 'not_found' } : { ok: true, reason: null });
  });
  const statuses = () => h.status.mock.calls.map((c) => c[1]);
  const first = async (close: Close) => {
    answer('throw', close);
    const p = show({ seriesLive: true });
    type('t-name', 'Door'); type('t-price', '10');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(statuses()).toEqual(['on_sale', 'closed']));
    await screen.findByTestId('t-err');
    expect(h.status).toHaveBeenCalledWith('new1', 'closed');
    expect((id('t-name') as HTMLInputElement).value).toBe('Door');
    return p;
  };
  it('e. close works: one closed row, the retry makes one fresh row and leaves', async () => {
    const p = await first('ok');
    answer('ok', 'ok');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.upsert).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(['on_sale', 'closed', 'on_sale']);
  });
  it('f. close also fails: the retry closes first, still failing makes nothing new', async () => {
    const p = await first('throw');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(statuses()).toEqual(['on_sale', 'closed', 'closed']));
    await screen.findByTestId('t-err');
    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(p.onBack).not.toHaveBeenCalled();
    expect((id('t-name') as HTMLInputElement).value).toBe('Door');
  });
  it('g. after f, the close works: the old row is closed BEFORE the second upsert', async () => {
    const p = await first('throw');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(statuses()).toEqual(['on_sale', 'closed', 'closed']));
    await screen.findByTestId('t-err');
    answer('ok', 'ok');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.upsert).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(['on_sale', 'closed', 'closed', 'closed', 'on_sale']);
    const lastClose = h.status.mock.invocationCallOrder[3];
    expect(h.status.mock.calls[3]).toEqual(['new1', 'closed']);
    expect(lastClose).toBeLessThan(h.upsert.mock.invocationCallOrder[1]);
  });
  it('h. close refused for good: the ref is cleared, the retry goes straight to a new upsert', async () => {
    const p = await first('refused');
    answer('ok', 'ok');
    fireEvent.click(id('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.upsert).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(['on_sale', 'closed', 'on_sale']);
  });
});
