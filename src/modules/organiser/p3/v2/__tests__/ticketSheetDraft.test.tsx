// @vitest-environment jsdom
// Typing is never lost: a read finishing does not remount the sheet, and the form is kept on the phone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';

const h = vi.hoisted(() => ({ upsert: vi.fn(), status: vi.fn(), ws: vi.fn(), step: vi.fn(), rmStep: vi.fn() }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...((await orig()) as object),
  setTicketStatus: (id: string, s: string) => h.status(id, s),
  upsertTicketType: (d: unknown) => h.upsert(d),
  setPriceStep: (d: unknown) => h.step(d),
  removePriceStep: (id: string) => h.rmStep(id),
  fetchManagedTypes: () => Promise.resolve({ ok: true, types: [] }),
}));
vi.mock('@/modules/organiser/shared/runCommands', async (orig) => ({ ...((await orig()) as object), fetchEventWorkspace: (id: string) => h.ws(id) }));
import { TicketSheetV2, ticketSheetKey } from '../TicketSheetV2';
import { ticketDraftKey } from '../useTicketDraft';
import { clearPersonScopedStorage, notePerson } from '@/lib/personScopedStorage';

const type = { id: 't1', name: 'Class', capacity: 40, occurrenceId: null, salesOpenAt: null, salesCloseAt: null, pricePence: 1200, status: 'on_sale' as const };
const props = { organiserId: 'o1', seriesId: 's1', seriesLive: true, basePence: 1200, steps: [], oneOff: false, soldMax: 0, pence: 0, onClose: vi.fn(), onDone: vi.fn(), onFail: vi.fn() };

/** The parent as TicketsV2 wires it: the key comes from ticketSheetKey; the sold read finishes after the sheet opened. */
function Parent({ keyOf }: { keyOf: (loaded: boolean) => string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <button data-testid="load" onClick={() => setLoaded(true)} />
      <TicketSheetV2 key={keyOf(loaded)} {...props} type={type} soldKnown={loaded} soldAll={0} />
    </>
  );
}

beforeEach(() => { localStorage.clear(); h.upsert.mockReset().mockResolvedValue({ ok: true, reason: null, id: 't1' }); h.status.mockReset().mockResolvedValue({ ok: true, reason: null }); h.step.mockReset().mockResolvedValue({ ok: true, reason: null }); h.rmStep.mockReset().mockResolvedValue({ ok: true, reason: null }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('sheet does not remount when the sales read finishes', () => {
  it('typed name survives loading -> ok', () => {
    render(<Parent keyOf={() => ticketSheetKey('t1')} />);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'My typing' } });
    fireEvent.click(screen.getByTestId('load'));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('My typing');
  });
  it('the OLD key (changes with the read) loses it when no draft is kept: proves the test bites', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    render(<Parent keyOf={(l) => `t1:${l ? 'false' : 'loading'}`} />);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'My typing' } });
    fireEvent.click(screen.getByTestId('load'));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class');
  });
});

describe('draft copy on the phone', () => {
  const open = (t: typeof type | null = type) => render(<TicketSheetV2 {...props} type={t} soldAll={0} soldKnown />);
  it('restores after unmount for the same ticket', () => {
    const a = open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    fireEvent.change(screen.getByTestId('t-qty'), { target: { value: '77' } });
    a.unmount();
    open();
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
    expect((screen.getByTestId('t-qty') as HTMLInputElement).value).toBe('77');
  });
  it('another ticket gets no draft', () => {
    const a = open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    a.unmount();
    open({ ...type, id: 't2' });
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class');
  });
  it('a draft made against a changed server row is dropped', () => {
    const a = open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    a.unmount();
    open({ ...type, capacity: 99 });
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class');
    expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).toBeNull();
  });
  const nameBox = () => screen.getByTestId('t-name') as HTMLInputElement;
  it('belongs to one account: kept over an expired session, gone for another account and at sign-out', () => {
    const type1 = () => { const a = open(); fireEvent.change(nameBox(), { target: { value: 'Typed' } }); a.unmount(); };
    notePerson('u-a'); type1();
    notePerson(null); notePerson('u-a');
    const again = open(); expect(nameBox().value).toBe('Typed'); again.unmount();
    notePerson(null); notePerson('u-b');
    const other = open(); expect(nameBox().value).toBe('Class'); other.unmount();
    type1(); clearPersonScopedStorage();
    expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).toBeNull();
  });
  it('a form left open over an account change is not written under the new account', () => {
    notePerson('u-a'); open();
    fireEvent.change(nameBox(), { target: { value: 'Typed' } });
    notePerson('u-b');
    fireEvent.change(nameBox(), { target: { value: 'Typed more' } });
    expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).toBeNull();
  });
  it('an untouched form stores nothing', () => { open(); expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).toBeNull(); });
  it('a successful save clears it', async () => {
    open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).not.toBeNull();
    fireEvent.click(screen.getByTestId('t-done'));
    await waitFor(() => expect(props.onDone).toHaveBeenCalled());
    expect(localStorage.getItem(ticketDraftKey('s1', 't1'))).toBeNull();
  });
  it('a new ticket keeps its draft under "new"', () => {
    const a = open(null);
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Fresh' } });
    expect(localStorage.getItem(ticketDraftKey('s1', null))).not.toBeNull();
    a.unmount();
    open(null);
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Fresh');
  });
  it('a stored draft with a malformed bird row or early tier is ignored', () => {
    const a = open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    a.unmount();
    const k = ticketDraftKey('s1', 't1');
    const good = JSON.parse(localStorage.getItem(k) as string);
    for (const bad of [{ birds: ['x'] }, { birds: [null] }, { early: 'x' }, { early: null }]) {
      cleanup();
      localStorage.setItem(k, JSON.stringify({ ...good, ...bad }));
      open();
      expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class');
    }
  });
  it('localStorage throwing does not crash', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied'); });
    open();
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Typed');
  });
});

describe('sales arriving after the sheet opened (live price step)', () => {
  // a started step: unsold the sheet shows it as an early-bird row; sold it is history (formOfType)
  const steps = [{ id: 'st1', effectiveFrom: '2026-01-01T00:00:00Z', pricePence: 1500, isLive: true }];
  const el = (soldAll: number) => <TicketSheetV2 {...props} steps={steps} type={type} soldAll={soldAll} soldKnown />;
  it('an untouched form becomes the sold shape', () => {
    const r = render(el(0));
    expect(screen.queryByTestId('eb-row-0')).not.toBeNull();
    r.rerender(el(3));
    expect(screen.queryByTestId('eb-row-0')).toBeNull();
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('15.00');
  });
  it('a touched form is kept as typed', () => {
    const r = render(el(0));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'My typing' } });
    r.rerender(el(3));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('My typing');
    expect(screen.queryByTestId('eb-row-0')).not.toBeNull();
  });
  it('typing kept while sales arrived survives closing and reopening', () => {
    const r = render(el(0));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'My typing' } });
    r.rerender(el(3));
    r.unmount();
    render(el(3));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('My typing');
  });
  // review 2748w-r2 BLOCK: a typed form still in the UNSOLD shape must not go through the sold save path
  // (it dropped the live price 15.00 -> 10.00... here 12.00 and added a past-dated copy of the started step)
  it('Done after sales arrived on a typed unsold-shape form writes nothing, then saves the sold way', async () => {
    const onDone = vi.fn();
    const at = (soldAll: number) => <TicketSheetV2 {...props} onDone={onDone} steps={steps} type={type} soldAll={soldAll} soldKnown />;
    const r = render(at(0));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Renamed' } });
    r.rerender(at(3));
    fireEvent.click(screen.getByTestId('t-done'));
    await waitFor(() => expect(screen.getByTestId('t-err').textContent).toBe('The sales count changed while you were editing. Check the price, then press Done again.'));
    expect(h.upsert).not.toHaveBeenCalled();
    expect(h.step).not.toHaveBeenCalled();
    expect(h.rmStep).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    // typed values kept; only the price fields are rebuilt in the sold shape
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Renamed');
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('15.00');
    expect(screen.queryByTestId('eb-row-0')).toBeNull();
    fireEvent.click(screen.getByTestId('t-done'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ id: 't1', name: 'Renamed', pricePence: 1200, capacity: 40 });
    // the live price is untouched: no new step, nothing removed
    expect(h.step).not.toHaveBeenCalled();
    expect(h.rmStep).not.toHaveBeenCalled();
  });
  it('a draft saved in the unsold shape after sales arrived is still caught on reopen', async () => {
    const r = render(el(0));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Renamed' } });
    r.rerender(el(3));
    r.unmount();
    render(el(3));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Renamed');
    fireEvent.click(screen.getByTestId('t-done'));
    await waitFor(() => expect(screen.queryByTestId('t-err')).not.toBeNull());
    expect(h.upsert).not.toHaveBeenCalled();
    expect(h.step).not.toHaveBeenCalled();
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('15.00');
  });
  // review 2748w-r3 BLOCK: with no started step the sold and unsold forms are identical, so a typed price is not a
  // shape change: Done must save it (as a sold price change), never put the old price back
  describe('no started step (no steps, or future-only): typed price survives sales arriving', () => {
    const future = [{ id: 'fs1', effectiveFrom: '2099-01-01T00:00:00Z', pricePence: 1800, isLive: false }];
    for (const [label, st] of [['no steps', []], ['future-only steps', future]] as const) {
      const at = (soldAll: number, onDone = vi.fn()) => <TicketSheetV2 {...props} onDone={onDone} steps={st} type={type} soldAll={soldAll} soldKnown />;
      it(`${label}: typed 14.00, sales arrive, Done saves 1400 with no message`, async () => {
        const onDone = vi.fn();
        const r = render(at(0, onDone));
        fireEvent.change(screen.getByTestId('t-price'), { target: { value: '14.00' } });
        r.rerender(at(3, onDone));
        fireEvent.click(screen.getByTestId('t-done'));
        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(screen.queryByTestId('t-err')).toBeNull();
        expect(h.step).toHaveBeenCalledTimes(1);
        expect(h.step.mock.calls[0][0]).toMatchObject({ p_ticket_type_id: 't1', p_price_pence: 1400 });
        expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('14.00');
      });
      it(`${label}: typed 14.00 kept through close and reopen after sales arrived, Done saves 1400`, async () => {
        const onDone = vi.fn();
        const r = render(at(0, onDone));
        fireEvent.change(screen.getByTestId('t-price'), { target: { value: '14.00' } });
        r.rerender(at(3, onDone));
        r.unmount();
        render(at(3, onDone));
        expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('14.00');
        fireEvent.click(screen.getByTestId('t-done'));
        await waitFor(() => expect(onDone).toHaveBeenCalled());
        expect(screen.queryByTestId('t-err')).toBeNull();
        expect(h.step).toHaveBeenCalledTimes(1);
        expect(h.step.mock.calls[0][0]).toMatchObject({ p_price_pence: 1400 });
      });
    }
  });
  it('a draft made in the unsold shape is dropped once the ticket has sales', () => {
    const r = render(el(0));
    fireEvent.change(screen.getByTestId('t-name'), { target: { value: 'Typed' } });
    r.unmount();
    render(el(3));
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class');
  });
});
