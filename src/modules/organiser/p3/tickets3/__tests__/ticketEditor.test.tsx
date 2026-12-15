// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  fl: {} as Record<string, boolean>,
  upsert: vi.fn(), step: vi.fn(), rmStep: vi.fn(), status: vi.fn(), early: vi.fn(), manage: vi.fn(),
  wsLife: 'live', wsFormat: 'recurring', stripe: vi.fn(), onboard: vi.fn(),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const actual = await orig<{ flags: Record<string, unknown> }>();
  return { ...actual, flags: new Proxy(actual.flags, { get: (t, k: string) => (k in h.fl ? h.fl[k] : t[k]) }) };
});
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a), setPriceStep: (...a: unknown[]) => h.step(...a), removePriceStep: (...a: unknown[]) => h.rmStep(...a),
  setTicketStatus: (...a: unknown[]) => h.status(...a), setEarlyBird: (...a: unknown[]) => h.early(...a), fetchManagedTypes: (...a: unknown[]) => h.manage(...a),
  fetchStripeAccount: (...a: unknown[]) => h.stripe(...a), startOnboarding: (...a: unknown[]) => h.onboard(...a),
}));

import { TicketEditorForm, type EditorFormProps } from '../TicketEditor';
import { PAY_BLOCK_LIVE } from '../TicketEditor';
import { closeGate, getGate, subscribeGate } from '../../onboarding/gate';
import { isoToLondonInput, londonInputToIso, type TicketType } from '../../../tickets/ticketModel';

const type = (o: Partial<TicketType> = {}): TicketType => ({ id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 800, capacity: 50, reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'on_sale', manualSoldOut: false, ...o });
const base = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({
  organiserId: 'o1', seriesId: 's1', seriesName: 'Ritmo Fridays', seriesLive: true, oneOff: false, type: type(), basePence: 800, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), ...o,
});
const show = (o: Partial<EditorFormProps> = {}) => {
  const p = base(o);
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...p} /></MemoryRouter></QueryClientProvider>);
  return p;
};
const ok = { ok: true, id: 't1' };

beforeEach(() => {
  window.localStorage.clear();
  h.fl = { ticketEarlyBird: false };
  for (const f of [h.upsert, h.step, h.rmStep, h.status, h.early]) f.mockReset().mockResolvedValue(ok);
  h.manage.mockReset().mockResolvedValue({ ok: true, types: [] });
  h.stripe.mockReset().mockResolvedValue({ charges_enabled: true, details_submitted: true });
  h.onboard.mockReset().mockResolvedValue({ kind: 'failed', reason: null });
});
afterEach(cleanup);

const steps = [{ id: 'p1', effectiveFrom: '2099-01-01T00:00:00Z', pricePence: 500, isLive: false }];
const started = [{ id: 'p0', effectiveFrom: '2020-01-01T00:00:00Z', pricePence: 800, isLive: true }];
const disabled = (id: string) => (screen.getByTestId(id) as HTMLButtonElement).disabled;
const present = (id: string) => !!screen.queryByTestId(id);

describe('ticket editor matrix', () => {
  const rows: Array<{ name: string; o: Partial<EditorFormProps>; flag?: boolean; fields: string[]; save: boolean; remove: 'none' | 'on' | 'off' }> = [
    { name: 'new', o: { type: null, basePence: 0 }, fields: ['t-name', 't-price', 't-qty'], save: true, remove: 'none' },
    { name: 'existing unsold', o: {}, fields: ['t-name', 't-price', 't-qty', 't-sold'], save: true, remove: 'on' },
    { name: 'sold', o: { sold: 7, soldMax: 7 }, fields: ['t-qty', 't-busiest', 't-remove-hint'], save: true, remove: 'off' },
    { name: 'free', o: { type: type({ pricePence: 0 }), basePence: 0 }, fields: ['t-free-hint'], save: true, remove: 'on' },
    { name: 'early tier available', o: {}, flag: true, fields: ['t-early'], save: true, remove: 'on' },
    { name: 'date early birds', o: { steps }, fields: ['eb'], save: true, remove: 'on' },
    { name: 'draft series', o: { seriesLive: false }, fields: ['t-qty'], save: true, remove: 'on' },
    { name: 'live series', o: { seriesLive: true }, fields: ['t-qty'], save: true, remove: 'on' },
    { name: 'ended', o: { readOnly: true }, fields: ['tix3-readonly'], save: false, remove: 'none' },
    { name: 'manager (counts only)', o: { sold: 3, soldMax: 3 }, fields: ['t-sold'], save: true, remove: 'off' },
    { name: 'sales count unknown', o: { soldKnown: false }, fields: ['t-remove-hint'], save: true, remove: 'off' },
    { name: 'series-wide recurring', o: {}, fields: ['t-per-date'], save: true, remove: 'on' },
  ];
  for (const r of rows) {
    it(r.name, () => {
      h.fl.ticketEarlyBird = !!r.flag;
      show(r.o);
      for (const f of r.fields) expect(present(f), f).toBe(true);
      expect(present('t-save')).toBe(r.save);
      if (r.remove === 'none') expect(present('t-remove')).toBe(false);
      else expect(disabled('t-remove')).toBe(r.remove === 'off');
      if (r.name === 'ended') expect((screen.getByTestId('t-name') as HTMLInputElement).disabled).toBe(true);
      expect(document.body.textContent).not.toMatch(/revenue|earned|gross|£\d+ taken/i);
    });
  }
  it('manager sees no money on the sold line', () => {
    show({ sold: 3 });
    expect(screen.getByTestId('t-sold').textContent).toBe('3 sold across all dates');
  });
  it('one-off has no "per date" hint', () => {
    show({ oneOff: true });
    expect(present('t-per-date')).toBe(false);
  });
});

describe('onboarding refusal opens the gate sheet, not an error line', () => {
  const refused = { message: 'onboarding_incomplete', details: '{"organiser_id":"o1","missing":["photo"]}' };
  let off: () => void;
  beforeEach(() => { off = subscribeGate(() => {}); });
  afterEach(() => { closeGate(); off(); });
  it('ticket save', async () => {
    h.upsert.mockRejectedValue(refused);
    const p = show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Early' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(getGate()?.organiserId).toBe('o1'));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Early');
    expect(document.body.textContent).not.toMatch(/not saved/i);
    expect(p.onBack).not.toHaveBeenCalled();
  });
  it('early bird save: stays on the page with what was typed', async () => {
    h.fl.ticketEarlyBird = true;
    h.early.mockRejectedValue(refused);
    const p = show();
    fireEvent.click(screen.getByTestId('t-early'));
    fireEvent.change(screen.getByTestId('t-early-price'), { target: { value: '5' } });
    fireEvent.change(screen.getByTestId('t-early-count'), { target: { value: '10' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(getGate()?.organiserId).toBe('o1'));
    expect((screen.getByTestId('t-early-price') as HTMLInputElement).value).toBe('5');
    expect(p.onBack).not.toHaveBeenCalled();
  });
});

describe('ticket editor saving', () => {
  it('existing: a changed name calls the upsert and goes back with Saved', async () => {
    const p = show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Early' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith('Saved'));
    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ id: 't1', name: 'Early', pricePence: 800, capacity: 50 });
  });
  it('untouched save sends nothing', async () => {
    const p = show();
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith(undefined));
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('new on a draft series: upsert, no status write', async () => {
    h.upsert.mockResolvedValue({ ok: true, id: 'new1' });
    const p = show({ type: null, basePence: 0, seriesLive: false });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Door' } });
    fireEvent.change(screen.getByTestId('t-price'), { target: { value: '10' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ id: null, name: 'Door', pricePence: 1000, capacity: 50 });
    expect(h.status).not.toHaveBeenCalled();
  });
  it('quantity below the busiest night is refused before any write', async () => {
    show({ sold: 7, soldMax: 7 });
    fireEvent.change(screen.getByTestId('t-qty'), { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('t-save'));
    expect((await screen.findByTestId('t-err')).textContent).toMatch(/cannot be lower than 7/);
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('a failed save keeps what was typed and shows the error', async () => {
    h.upsert.mockResolvedValue({ ok: false, reason: 'stale' });
    const p = show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await screen.findByTestId('t-err');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    expect(p.onBack).not.toHaveBeenCalled();
    expect(disabled('t-save')).toBe(false);
  });
  it('a second tap while busy is ignored', async () => {
    let release: (v: unknown) => void = () => undefined;
    h.upsert.mockReturnValue(new Promise((r) => { release = r; }));
    show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Slow' } });
    fireEvent.click(screen.getByTestId('t-save'));
    fireEvent.click(screen.getByTestId('t-save'));
    expect(h.upsert).toHaveBeenCalledTimes(1);
    release(ok);
    await waitFor(() => expect(disabled('t-save')).toBe(false));
  });
  it('remove closes the ticket and goes back with the removed line', async () => {
    const p = show();
    fireEvent.click(screen.getByTestId('t-remove'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith('Ticket removed'));
    expect(h.status).toHaveBeenCalledWith('t1', 'closed');
  });
  it('restores a typed draft made against the same row', () => {
    const first = show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Half typed' } });
    cleanup();
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...first} /></MemoryRouter></QueryClientProvider>);
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Half typed');
  });
});

describe('ticket editor fix round 1', () => {
  it('sales arriving mid-typing keep the typed draft', () => {
    const p = base();
    const ui = (q: EditorFormProps) => <QueryClientProvider client={qc}><MemoryRouter><TicketEditorForm {...q} /></MemoryRouter></QueryClientProvider>;
    const qc = new QueryClient();
    const r = render(ui(p));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    r.rerender(ui({ ...p, sold: 4, soldMax: 4, steps }));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    expect(window.localStorage.length).toBeGreaterThan(0);
    // the stored draft follows the new row (needs draft.save in the effect deps)
    expect(JSON.parse(window.localStorage.getItem('tixdraft:s1:t1')!).base).toContain('true');
  });
  it('untouched form + sales arrive: Save raises no SHAPE_CHANGED error', async () => {
    const p = base({ steps: started });
    const qc = new QueryClient();
    const ui = (q: EditorFormProps) => <QueryClientProvider client={qc}><MemoryRouter><TicketEditorForm {...q} /></MemoryRouter></QueryClientProvider>;
    const r = render(ui(p));
    r.rerender(ui({ ...p, sold: 4, soldMax: 4 }));
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(present('t-err')).toBe(false);
  });
  it('typed price + sales arrive: Save asks for a second tap, never says Done', async () => {
    const p = base({ steps: started });
    const qc = new QueryClient();
    const ui = (q: EditorFormProps) => <QueryClientProvider client={qc}><MemoryRouter><TicketEditorForm {...q} /></MemoryRouter></QueryClientProvider>;
    const r = render(ui(p));
    fireEvent.change(screen.getByTestId('t-price'), { target: { value: '12' } });
    r.rerender(ui({ ...p, sold: 4, soldMax: 4 }));
    fireEvent.click(screen.getByTestId('t-save'));
    const txt = (await screen.findByTestId('t-err')).textContent ?? '';
    expect(txt).toContain('tap Save ticket again');
    expect(txt).not.toContain('Done');
    expect(p.onBack).not.toHaveBeenCalled();
  });
  it('error strings never say Done or Cheaper first tickets', async () => {
    h.fl.ticketEarlyBird = true;
    h.manage.mockResolvedValue({ ok: true, types: [] });
    show({ managed: { id: 't1', earlyPricePence: 500, earlyCapacity: 5 } as never });
    fireEvent.click(screen.getByTestId('t-free'));
    fireEvent.click(screen.getByTestId('t-save'));
    const txt = (await screen.findByTestId('t-err')).textContent ?? '';
    expect(txt).toMatch(/then save\.$/);
    expect(txt).not.toMatch(/Done|Cheaper first tickets/);
  });
  it('archived read-only text uses the event lock wording', () => {
    show({ readOnly: true, lockText: "This event is archived, so it can't be changed here." });
    expect(screen.getByTestId('tix3-readonly').textContent).toMatch(/archived/);
  });
  it('early tier is written after the upsert', async () => {
    h.fl.ticketEarlyBird = true;
    h.early.mockResolvedValue({ ok: true });
    const order: string[] = [];
    h.upsert.mockImplementation(async () => { order.push('upsert'); return ok; });
    h.early.mockImplementation(async () => { order.push('early'); return { ok: true }; });
    const p = show();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Tier' } });
    fireEvent.click(screen.getByTestId('t-early'));
    fireEvent.change(screen.getByTestId('t-early-price'), { target: { value: '5' } });
    fireEvent.change(screen.getByTestId('t-early-count'), { target: { value: '10' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(order).toEqual(['upsert', 'early']);
  });
  it('failure restore: refetch the managed row and force-write the old form', async () => {
    h.step.mockResolvedValueOnce({ ok: false, reason: 'stale' }).mockResolvedValue(ok);
    show({ sold: 3, soldMax: 3 });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Broken' } });
    fireEvent.change(screen.getByTestId('t-price'), { target: { value: '12' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await screen.findByTestId('t-err');
    await waitFor(() => expect(h.manage).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalledTimes(2));
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: 't1', name: 'General' });
  });
});

describe('ticket editor payments card', () => {
  const connected = { charges_enabled: true, details_submitted: true };
  const waiting = { charges_enabled: false, details_submitted: true };
  const none = null;
  const typePrice = (v: string) => fireEvent.change(screen.getByTestId('t-price'), { target: { value: v } });
  const card = () => screen.queryByTestId('t-pay');

  it('owner, not connected, paid new ticket: card with Connect button, hold note', async () => {
    h.stripe.mockResolvedValue(none);
    show({ type: null, basePence: 0, role: 'owner', seriesLive: false });
    typePrice('8');
    expect(await screen.findByTestId('t-pay')).toBeTruthy();
    expect(card()!.textContent).toContain('Connect payments to sell this');
    expect(card()!.textContent).toContain('Takes about 5 minutes. Your ticket is saved meanwhile.');
    expect(screen.getByTestId('t-pay-connect').textContent).toBe('Connect payments');
    expect(screen.getByTestId('t-hold-note').textContent).toBe('Saved as Not on sale');
  });
  it('card is the first thing in the body, above Name', async () => {
    h.stripe.mockResolvedValue(none);
    show({ role: 'owner' });
    const c = await screen.findByTestId('t-pay');
    expect(c.compareDocumentPosition(screen.getByTestId('t-name')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('new paid ticket is saved but never put on sale while the card shows', async () => {
    h.stripe.mockResolvedValue(none);
    const p = show({ type: null, basePence: 0, role: 'owner', seriesLive: false });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'GA' } });
    typePrice('8');
    await screen.findByTestId('t-pay');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith('Saved. Not on sale until payments are connected.'));
    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(h.status).not.toHaveBeenCalled();
  });
  it('LIVE event, not connected, new paid ticket: Save writes nothing, shows the block, keeps typing', async () => {
    h.stripe.mockResolvedValue(none);
    const p = show({ type: null, basePence: 0, role: 'owner', seriesLive: true });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'GA' } });
    typePrice('8');
    await screen.findByTestId('t-pay');
    fireEvent.click(screen.getByTestId('t-save'));
    expect((await screen.findByTestId('t-err')).textContent).toBe(PAY_BLOCK_LIVE);
    expect(PAY_BLOCK_LIVE).toBe('Connect payments first, then save this ticket.');
    expect(h.upsert).not.toHaveBeenCalled();
    expect(h.status).not.toHaveBeenCalled();
    expect(p.onBack).not.toHaveBeenCalled();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('GA');
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('8');
    expect(present('t-hold-note')).toBe(false);
  });
  it('LIVE event, partly set up Stripe: title says Finish connecting payments', async () => {
    h.stripe.mockResolvedValue({ charges_enabled: false, details_submitted: false });
    show({ type: null, basePence: 0, role: 'owner', seriesLive: true });
    typePrice('8');
    expect((await screen.findByTestId('t-pay')).textContent).toContain('Finish connecting payments');
  });
  it('connected: no card, new paid ticket goes on sale', async () => {
    const p = show({ type: null, basePence: 0, role: 'owner' });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'GA' } });
    typePrice('8');
    await waitFor(() => expect(h.stripe).toHaveBeenCalled());
    expect(card()).toBeNull();
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.status).toHaveBeenCalledWith('t1', 'on_sale');
  });
  it('unknown Stripe (read failed): no card, no hold, server still decides', async () => {
    h.stripe.mockRejectedValue(new Error('down'));
    const p = show({ type: null, basePence: 0, role: 'owner' });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'GA' } });
    typePrice('8');
    await waitFor(() => expect(h.stripe).toHaveBeenCalled());
    expect(card()).toBeNull();
    expect(present('t-hold-note')).toBe(false);
    h.status.mockResolvedValue({ ok: false, reason: 'stripe_not_connected' });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(h.status).toHaveBeenCalledWith('t1', 'on_sale'));
    await screen.findByTestId('t-err');
    expect(p.onBack).not.toHaveBeenCalled();
  });
  it('free ticket never shows the card', async () => {
    h.stripe.mockResolvedValue(none);
    show({ type: type({ pricePence: 0 }), basePence: 0, role: 'owner' });
    await waitFor(() => expect(h.stripe).toHaveBeenCalled());
    expect(card()).toBeNull();
  });
  it('existing paid ticket: card shows, status never touched, no hold note', async () => {
    h.stripe.mockResolvedValue(none);
    const p = show({ role: 'owner' });
    await screen.findByTestId('t-pay');
    expect(present('t-hold-note')).toBe(false);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Renamed' } });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalledWith('Saved'));
    expect(h.status).not.toHaveBeenCalled();
  });
  it('waiting: Stripe is checking, no button', async () => {
    h.stripe.mockResolvedValue(waiting);
    show({ role: 'owner' });
    await screen.findByTestId('t-pay');
    expect(card()!.textContent).toContain('Stripe is checking your details');
    expect(screen.getByTestId('t-pay-line').textContent).toContain('Stripe is still checking');
    expect(present('t-pay-connect')).toBe(false);
  });
  it('manager: ask the owner, no button', async () => {
    h.stripe.mockResolvedValue(none);
    show({ role: 'manager' });
    await screen.findByTestId('t-pay');
    expect(card()!.textContent).toContain('Ask the owner to connect payments');
    expect(screen.getByTestId('t-pay-line').textContent).toBe('Ask the owner to set up payouts.');
    expect(present('t-pay-connect')).toBe(false);
  });
  it('read-only (event over): no card', async () => {
    h.stripe.mockResolvedValue(none);
    show({ readOnly: true, role: 'owner' });
    await waitFor(() => expect(h.stripe).toHaveBeenCalled());
    expect(card()).toBeNull();
  });
  it('Connect: busy while asking, error line on failure, returns to this editor', async () => {
    h.stripe.mockResolvedValue(none);
    let release: (v: unknown) => void = () => {};
    h.onboard.mockReturnValue(new Promise((r) => { release = r; }));
    show({ role: 'owner' });
    const b = await screen.findByTestId('t-pay-connect');
    fireEvent.click(b);
    await waitFor(() => expect((screen.getByTestId('t-pay-connect') as HTMLButtonElement).disabled).toBe(true));
    expect(screen.getByTestId('t-pay-connect').getAttribute('aria-busy')).toBe('true');
    expect(h.onboard.mock.calls[0][1]).toContain('stripe=return');
    release({ kind: 'failed', reason: null });
    await screen.findByTestId('t-pay-err');
    expect(screen.getByTestId('t-pay-err').getAttribute('role')).toBe('alert');
    expect((screen.getByTestId('t-pay-connect') as HTMLButtonElement).disabled).toBe(false);
  });
  it('switched off: same title, not-available line, no button', async () => {
    h.stripe.mockResolvedValue(none);
    h.onboard.mockResolvedValue({ kind: 'not_configured' });
    show({ role: 'owner' });
    fireEvent.click(await screen.findByTestId('t-pay-connect'));
    await waitFor(() => expect(screen.getByTestId('t-pay-line').textContent).toBe('Payments are not available right now.'));
    expect(present('t-pay-connect')).toBe(false);
  });
  it('typed input is kept (draft untouched) when the card appears', async () => {
    h.stripe.mockResolvedValue(none);
    show({ type: null, basePence: 0, role: 'owner' });
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    typePrice('9');
    await screen.findByTestId('t-pay');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('9');
  });
});

describe('sale dates row (B4a)', () => {
  const type2 = (o: Partial<TicketType> = {}) => type(o);
  const own = (o: Partial<EditorFormProps> = {}) => show({ role: 'owner', ...o });
  const setv = (id: string, v: string) => fireEvent.change(screen.getByTestId(id), { target: { value: v } });
  const sent = () => h.upsert.mock.calls[0]?.[0] as Record<string, unknown> | undefined;

  it('no dates: collapsed, says Off', () => {
    own();
    expect(screen.getByTestId('t-sd-line').textContent).toBe('Off · opens now, closes at the event');
    expect(present('t-sd-open')).toBe(false);
  });
  it('tap opens both fields', () => {
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    expect(present('t-sd-open')).toBe(true);
    expect(present('t-sd-close')).toBe(true);
  });
  it('both stored: opens expanded with a day-month line', () => {
    own({ type: type2({ salesOpenAt: '2099-12-31T12:00:00Z', salesCloseAt: '2100-02-05T12:00:00Z' }) });
    expect(screen.getByTestId('t-sd-line').textContent).toBe('31 December to 5 February');
    expect((screen.getByTestId('t-sd-open') as HTMLInputElement).value).toBe('2099-12-31T12:00');
  });
  it('only open / only close lines', () => {
    own({ type: type2({ salesOpenAt: '2099-12-31T12:00:00Z' }) });
    expect(screen.getByTestId('t-sd-line').textContent).toBe('Opens 31 December');
    cleanup();
    own({ type: type2({ salesCloseAt: '2100-02-05T12:00:00Z' }) });
    expect(screen.getByTestId('t-sd-line').textContent).toBe('Closes 5 February');
  });
  it('closed window says Sales closed and stays editable', () => {
    own({ type: type2({ salesCloseAt: '2020-11-30T12:00:00Z' }) });
    expect(screen.getByTestId('t-sd-line').textContent).toBe('Sales closed 30 November');
    expect((screen.getByTestId('t-sd-close') as HTMLInputElement).disabled).toBe(false);
  });
  it('untouched ticket sends nothing (even with stored dates)', async () => {
    const p = own({ type: type2({ salesOpenAt: '2099-12-31T12:00:00Z' }) });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(p.onBack).toHaveBeenCalled());
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('changed dates are sent as instants', async () => {
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-open', '2099-12-31T12:00');
    setv('t-sd-close', '2100-02-05T20:00');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalled());
    expect(sent()).toMatchObject({ salesOpenAt: '2099-12-31T12:00:00.000Z', salesCloseAt: '2100-02-05T20:00:00.000Z' });
  });
  it('Clear sends null for that date and keeps the other', async () => {
    own({ type: type2({ salesOpenAt: '2099-12-31T12:00:00Z', salesCloseAt: '2100-02-05T12:00:00Z' }) });
    fireEvent.click(screen.getByTestId('t-sd-close-clear'));
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalled());
    expect(sent()).toMatchObject({ salesOpenAt: '2099-12-31T12:00:00Z', salesCloseAt: null });
  });
  it('London DST: typed wall-clock times are sent as the right instant', async () => {
    const cases: Array<[string, string]> = [
      ['2026-03-29T03:00', '2026-03-29T02:00:00.000Z'],
      ['2026-10-25T00:30', '2026-10-24T23:30:00.000Z'],
      ['2026-10-25T02:30', '2026-10-25T02:30:00.000Z'],
    ];
    for (const [typed, iso] of cases) {
      cleanup(); h.upsert.mockClear();
      own();
      fireEvent.click(screen.getByTestId('t-sd-toggle'));
      setv('t-sd-open', typed);
      fireEvent.click(screen.getByTestId('t-save'));
      await waitFor(() => expect(h.upsert).toHaveBeenCalled());
      expect(sent()).toMatchObject({ salesOpenAt: iso });
    }
  });
  it('London DST: 29 Mar 01:30 does not exist; pinned to what londonInputToIso returns', async () => {
    const expected = londonInputToIso('2026-03-29T01:30');
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-open', '2026-03-29T01:30');
    fireEvent.click(screen.getByTestId('t-save'));
    if (expected === null) {
      await waitFor(() => expect(screen.getByTestId('t-sd-open-err').textContent).toBe('Pick a date and time.'));
      expect(h.upsert).not.toHaveBeenCalled();
    } else {
      await waitFor(() => expect(h.upsert).toHaveBeenCalled());
      expect(sent()).toMatchObject({ salesOpenAt: expected });
    }
  });
  it('London DST: stored instants convert to London time and back unchanged', () => {
    for (const x of ['2026-03-29T01:30:00.000Z', '2026-10-25T01:30:00.000Z']) {
      expect(londonInputToIso(isoToLondonInput(x))).toBe(x);
    }
  });
  it('London DST: an untouched stored edge time is not rewritten', async () => {
    // 2026-10-25T00:30Z is the FIRST 01:30 London; the input string cannot tell it from the second, so only the untouched short-circuit keeps it.
    for (const iso of ['2026-03-29T00:30:00.000Z', '2026-10-25T00:30:00.000Z', '2026-10-25T01:30:00.000Z']) {
      cleanup(); h.upsert.mockClear();
      const p = own({ type: type2({ salesOpenAt: iso }) });
      fireEvent.click(screen.getByTestId('t-save'));
      await waitFor(() => expect(p.onBack).toHaveBeenCalled());
      expect(h.upsert).not.toHaveBeenCalled();
    }
  });
  it('close before open: refused before any write, typed input kept', async () => {
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-open', '2099-12-31T12:00');
    setv('t-sd-close', '2099-12-30T12:00');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(screen.getByTestId('t-sd-close-err').textContent).toBe('Sales close must be after sales open.'));
    expect(screen.getByTestId('t-sd-close').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByTestId('t-sd-close-err').getAttribute('role')).toBe('alert');
    expect(h.upsert).not.toHaveBeenCalled();
    expect((screen.getByTestId('t-sd-close') as HTMLInputElement).value).toBe('2099-12-30T12:00');
  });
  it('new ticket with a close in the past is refused', async () => {
    own({ type: null, basePence: 0 });
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-close', '2020-01-01T12:00');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(screen.getByTestId('t-sd-close-err').textContent).toBe('Sales close is in the past.'));
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('server invalid_sales_window shows the same first line', async () => {
    h.upsert.mockResolvedValue({ ok: false, reason: 'invalid_sales_window' });
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-close', '2100-02-05T20:00');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(screen.getByTestId('t-sd-close-err').textContent).toBe('Sales close must be after sales open.'));
    expect((screen.getByTestId('t-sd-close') as HTMLInputElement).value).toBe('2100-02-05T20:00');
  });
  it('manager: read-only row, no fields, stored dates passed through unchanged', async () => {
    show({ role: 'manager', type: type2({ salesOpenAt: '2099-12-31T12:00:00Z', salesCloseAt: '2100-02-05T20:00:00Z' }) });
    expect(screen.getByTestId('t-sd-owner').textContent).toBe('The owner sets sale dates.');
    expect(present('t-sd-open')).toBe(false);
    setv('t-name', 'Renamed');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalled());
    expect(sent()).toMatchObject({ salesOpenAt: '2099-12-31T12:00:00Z', salesCloseAt: '2100-02-05T20:00:00Z' });
  });
  it('event over: fields disabled', () => {
    own({ readOnly: true, type: type2({ salesOpenAt: '2099-12-31T12:00:00Z' }) });
    expect((screen.getByTestId('t-sd-open') as HTMLInputElement).disabled).toBe(true);
  });
  it('typed dates survive a leave and return; an old draft without dates still restores', () => {
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-open', '2099-12-31T12:00');
    cleanup();
    own();
    expect((screen.getByTestId('t-sd-open') as HTMLInputElement).value).toBe('2099-12-31T12:00');
    expect(present('t-sd-close')).toBe(true);
    cleanup();
    const key = Object.keys(window.localStorage).find((k) => k.startsWith('tixdraft:'))!;
    const d = JSON.parse(window.localStorage.getItem(key)!);
    delete d.opensAt; delete d.closesAt; d.name = 'Typed';
    window.localStorage.setItem(key, JSON.stringify(d));
    own();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    expect((screen.getByTestId('t-sd-line').textContent)).toMatch(/^Off/);
  });
  it('Save is disabled and aria-busy while saving', async () => {
    let done: (v: unknown) => void = () => {};
    h.upsert.mockReturnValue(new Promise((r) => { done = r; }));
    own();
    fireEvent.click(screen.getByTestId('t-sd-toggle'));
    setv('t-sd-close', '2100-02-05T20:00');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(disabled('t-save')).toBe(true));
    expect(screen.getByTestId('t-save').getAttribute('aria-busy')).toBe('true');
    done(ok);
  });
});
