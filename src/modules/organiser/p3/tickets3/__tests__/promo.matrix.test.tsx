// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TicketEditorForm, PROMO_LOAD_FAILED, type EditorFormProps } from '../TicketEditor';
import { REASON_COPY } from '../../tickets/promo/promoModel';
import type { TicketType } from '../../../tickets/ticketModel';

const h = vi.hoisted(() => ({ props: null as null | { organiserId: string; seriesId: string; onSay: (t: string) => void; onAlert: (t: string) => void }, codes: 0, gate: null as null | Promise<void>, writes: 0, boom: false, upsert: vi.fn() }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<object>()), upsertTicketType: (...a: unknown[]) => h.upsert(...a) }));
vi.mock('../../tickets/promo/PromoSection', () => ({
  default: (pp: { organiserId: string; seriesId: string; onSay: (t: string) => void; onAlert: (t: string) => void }) => {
    h.props = pp;
    if (h.gate) throw h.gate;
    if (h.boom) throw new Error('promo chunk failed');
    return (
      <div data-testid="promo-mock">
        {h.codes === 0 ? <p data-testid="promo-empty">No promo codes yet. Tap Add a promo code to give buyers money off every ticket on this event.</p> : null}
        <ul>{Array.from({ length: h.codes }, (_, i) => <li key={i} style={{ maxWidth: '100%' }}>CODE{i}</li>)}</ul>
      </div>
    );
  },
}));

const type = (o: Partial<TicketType> = {}): TicketType => ({ id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 800, capacity: 80, reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'on_sale', manualSoldOut: false, ...o });
const props = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({ organiserId: 'o1', seriesId: 's1', seriesName: 'R', seriesLive: true, oneOff: false, type: type(), basePence: 800, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), dates: [], nights: [], ...o });
const show = (o: Partial<EditorFormProps> = {}) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...props(o)} /></MemoryRouter></QueryClientProvider>);
const SHORT = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/;
afterEach(() => { cleanup(); h.props = null; h.codes = 0; h.gate = null; h.boom = false; h.upsert.mockReset().mockResolvedValue({ ok: true, id: 't1' }); });

describe('promo section in the v3 editor', () => {
  it('shown on a saved paid ticket with the editor ids', async () => {
    show();
    expect(screen.getByTestId('t-promo').querySelector('h2')?.textContent).toBe('Promo codes');
    expect(screen.getByText('Codes work on every paid ticket of this event.')).toBeTruthy();
    await screen.findByTestId('promo-mock');
    expect(h.props).toMatchObject({ organiserId: 'o1', seriesId: 's1' });
  });
  it('not shown: new ticket, free ticket, ended event', () => {
    show({ type: null }); expect(screen.queryByTestId('t-promo')).toBeNull(); cleanup();
    show({ type: type({ pricePence: 0 }), basePence: 0 }); expect(screen.queryByTestId('t-promo')).toBeNull(); cleanup();
    show({ readOnly: true }); expect(screen.queryByTestId('t-promo')).toBeNull();
  });
  it('empty list says what to do', async () => {
    show();
    expect((await screen.findByTestId('promo-empty')).textContent).toMatch(/Tap Add a promo code/);
  });
  it('120 codes: Save is still there, nothing forces width', async () => {
    h.codes = 120; show();
    await screen.findByTestId('promo-mock');
    expect(screen.getAllByText(/^CODE/)).toHaveLength(120);
    expect(screen.getByTestId('t-save')).toBeTruthy();
    expect(screen.getByTestId('t-promo').className).toBe('tix3-promo');
  });
  it('slow chunk: fallback shows, form usable and typed name kept after it arrives', async () => {
    let done!: () => void;
    h.gate = new Promise<void>((r) => { done = () => { h.gate = null; r(); }; });
    show();
    expect(screen.getByTestId('t-promo-loading').getAttribute('aria-busy')).toBe('true');
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'VIP' } });
    await act(async () => { done(); await Promise.resolve(); });
    await screen.findByTestId('promo-mock');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('VIP');
  });
  it('say and alert show in role status / alert and survive typing', async () => {
    show();
    await screen.findByTestId('promo-mock');
    act(() => { h.props!.onSay('SPRING turned off. Buyers can no longer use it.'); });
    expect(screen.getByTestId('t-promo-note').getAttribute('role')).toBe('status');
    expect(screen.queryByTestId('t-promo-alert')).toBeNull();
    act(() => { h.props!.onAlert('Could not save the code.'); });
    expect(screen.getByTestId('t-promo-alert').getAttribute('role')).toBe('alert');
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    expect(screen.getByTestId('t-promo-alert').textContent).toBe('Could not save the code.');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    act(() => { h.props!.onSay('Second.'); });
    expect(screen.getByTestId('t-promo-note').textContent).toBe('Second.');
  });
  it('fail then succeed shows only the latest message, and the reverse', async () => {
    show();
    await screen.findByTestId('promo-mock');
    act(() => { h.props!.onAlert('Could not save the code.'); });
    act(() => { h.props!.onSay('Code saved.'); });
    expect(screen.queryByTestId('t-promo-alert')).toBeNull();
    expect(screen.getByTestId('t-promo-note').textContent).toBe('Code saved.');
    act(() => { h.props!.onAlert('Could not save the code.'); });
    expect(screen.queryByTestId('t-promo-note')).toBeNull();
    expect(screen.getByTestId('t-promo-alert').textContent).toBe('Could not save the code.');
  });
  it('promo create error: typed name kept, Save sends only changed keys, untouched save sends nothing', async () => {
    const p = props();
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...p} /></MemoryRouter></QueryClientProvider>);
    await screen.findByTestId('promo-mock');
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'VIP' } });
    act(() => { h.props!.onAlert('Could not save the code.'); });
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('VIP');
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(h.upsert).toHaveBeenCalledTimes(1));
    const sent = h.upsert.mock.calls[0][0] as Record<string, unknown>;
    expect(sent).toMatchObject({ id: 't1', name: 'VIP', pricePence: 800, capacity: 80 });
    cleanup(); h.upsert.mockClear();
    const q = props({ onBack: vi.fn() });
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...q} /></MemoryRouter></QueryClientProvider>);
    await screen.findByTestId('promo-mock');
    act(() => { h.props!.onAlert('Could not save the code.'); });
    fireEvent.click(screen.getByTestId('t-save'));
    await waitFor(() => expect(q.onBack).toHaveBeenCalled());
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('promo module throws on load: typed name kept, Save still there, retry line shows and works', async () => {
    h.boom = true;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    show();
    const retry = await screen.findByTestId('promo-retry');
    expect(retry.textContent).toBe(PROMO_LOAD_FAILED);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'VIP' } });
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('VIP');
    expect(screen.getByTestId('t-save')).toBeTruthy();
    h.boom = false;
    fireEvent.click(retry);
    await screen.findByTestId('promo-mock');
    expect(screen.queryByTestId('promo-retry')).toBeNull();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('VIP');
  });
  it('alert text passes through unchanged (PromoSection owns the refusal mapping)', async () => {
    show();
    await screen.findByTestId('promo-mock');
    act(() => { h.props!.onAlert(REASON_COPY.not_authorised); });
    expect(screen.getByTestId('t-promo-alert').textContent).toBe(REASON_COPY.not_authorised);
    expect(screen.getByTestId('t-promo-alert').textContent).not.toMatch(/£/);
  });
  it('no short weekday or month names in the new words', () => {
    show();
    expect(screen.getByTestId('t-promo').textContent).not.toMatch(SHORT);
  });
  it('adds no buttons of its own around the section', async () => {
    show();
    await screen.findByTestId('promo-mock');
    const own = Array.from(screen.getByTestId('t-promo').querySelectorAll('button')).filter((b) => !b.closest('[data-testid="promo-mock"]'));
    expect(own).toHaveLength(0);
  });
  it('promo chunk import REJECTS on first load: retry with no input touched loads a fresh chunk', async () => {
    vi.resetModules();
    let calls = 0;
    vi.doMock('../../tickets/promo/PromoSection', () => {
      calls += 1;
      if (calls === 1) throw new Error('Failed to fetch dynamically imported module');
      return { default: () => <div data-testid="promo-mock-2">loaded</div> };
    });
    vi.doMock('@/lib/lazyWithRetry', () => ({ lazyWithRetry: (f: () => Promise<{ default: never }>) => React.lazy(f) }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const mod = await import('../TicketEditor');
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><mod.TicketEditorForm {...props()} /></MemoryRouter></QueryClientProvider>);
    const retry = await screen.findByTestId('promo-retry');
    expect(retry.textContent).toBe(mod.PROMO_LOAD_FAILED);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'VIP' } });
    fireEvent.click(retry);
    await screen.findByTestId('promo-mock-2');
    expect(screen.queryByTestId('promo-retry')).toBeNull();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('VIP');
    vi.doUnmock('../../tickets/promo/PromoSection'); vi.doUnmock('@/lib/lazyWithRetry');
  });
});
