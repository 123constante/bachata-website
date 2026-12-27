// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: null as null | { email: string } }));
const rpc = vi.hoisted(() => vi.fn());
const sb = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { ...sb, getSession: async () => ({ data: { session: null } }) }, rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, authStatus: auth.user ? 'signed_in' : 'signed_out' }) }));
const api = vi.hoisted(() => ({ fetchPublicTicketTypes: vi.fn(), postTicketCheckout: vi.fn() }));
const finish = vi.hoisted(() => vi.fn());
vi.mock('@/lib/finishSignIn', () => ({ finishInPageSignIn: finish }));
vi.mock('../ticketCheckoutApi', async (orig) => ({ ...(await orig<typeof import('../ticketCheckoutApi')>()), ...api }));

import { SHEET_BACK_DRIFT_PX, SHEET_DRAG_CLOSE_PX, TicketPickerB1 } from '../TicketPickerB1';
import { flags as liveFlags } from '@/lib/featureFlags';

// flags is `as const` (readonly to the type checker), but these tests flip single flags at run
// time. Same object, mutable view: no cast, no runtime change.
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
const flags: Mutable<typeof liveFlags> = liveFlags;
import { basketTotals, buildPickerBody, cleanBasket, dateOnly, heldFrom, isEmail, perLine, sendCodeError, verifyCodeError } from '../pickerModel';
import type { PublicTicketType } from '../ticketCheckoutModel';
import { pickerPromoKey } from '../pickerPromo';

const NOW = new Date('2026-11-04T12:00:00Z');
const mk = (id: string, name: string, pricePence: number, extra: Partial<PublicTicketType> = {}): PublicTicketType => ({
  id, occurrenceId: null, name, pricePence, status: 'on_sale', remaining: 30, salesOpenAt: null, salesCloseAt: null, ...extra,
});
const TYPES = [mk('a', '1 Class + Latin Party', 1000), mk('b', 'Full Experience', 1500), mk('c', '5 Weeks Class', 6500, { remaining: 1 }), mk('d', 'Gone', 500, { status: 'sold_out' })];

function mount(search = '', types: PublicTicketType[] = TYPES) {
  api.fetchPublicTicketTypes.mockResolvedValue(types);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/event/e1${search}`]}>
        <TicketPickerB1 seriesId="e1" occurrenceId={null} title="Coco Loco" dateLine="Wed 18 Nov, 9pm" onClose={() => {}} now={NOW} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const LIVE = 'https://bachatacalendar.co.uk';
const assign = vi.fn();
/** The live origin (the preview guard passes) and a spy for the Stripe hop. */
const live = (origin = LIVE) => vi.stubGlobal('location', { ...window.location, assign, origin });
/** Signed in: the bar's Continue to Stripe goes straight to payment (no Check and pay card, no tick box). */
const pay = () => { fireEvent.click(screen.getByTestId('picker-continue')); };
const add = (n: string) => fireEvent.click(screen.getByRole('button', { name: `Add one ${n}` }));
const applyCode = (c: string) => { fireEvent.change(screen.getByLabelText('Promo code'), { target: { value: c } }); fireEvent.click(screen.getByRole('button', { name: 'Apply' })); };
/** ticket_promo_basket_preview_v1's reply. */
const priced = (subtotal: number, discount: number) => ({ data: { ok: true, subtotal, discount, total: subtotal - discount, lines: [] }, error: null });
const refused = (reason: string, line?: number) => ({ data: { ok: false, reason, line, subtotal: 1500, discount: 0, total: 1500 }, error: null });
const askedFor = (p_code: string, lines: [string, number][]) => ['ticket_promo_basket_preview_v1', { p_series: 'e1', p_code, p_lines: lines.map(([ticket_type, quantity]) => ({ ticket_type, quantity })), p_occurrence_id: null }];
const typeCode = (code: string) => code.split('').forEach((d, i) => fireEvent.change(screen.getByLabelText(`Digit ${i + 1}`), { target: { value: d } }));

beforeEach(() => { sessionStorage.clear(); auth.user = null; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); assign.mockReset(); Object.values(sb).forEach((f) => f.mockReset()); Object.values(api).forEach((f) => f.mockReset()); rpc.mockReset(); });

describe('pickerModel', () => {
  it('totals, clamps and drops unbuyable', () => {
    expect(cleanBasket({ a: 2, c: 9, d: 3, zz: 1 }, TYPES, NOW)).toEqual({ a: 2, c: 1 });
    // The 20-ticket cap is for the whole order, not per type (server MAX_QUANTITY).
    expect(cleanBasket({ a: 15, b: 10 }, TYPES, NOW)).toEqual({ a: 15, b: 5 });
    expect(basketTotals({ a: 2, b: 1 }, TYPES).subtotalPence).toBe(3500);
  });
  it('OTP copy: rate limit waits; wrong and expired read the same', () => {
    expect(sendCodeError({ status: 429, code: 'over_email_send_rate_limit' })).toMatch(/Wait a minute/);
    expect(sendCodeError({ status: 400, code: 'email_address_invalid' })).toMatch(/Check the address/);
    expect(verifyCodeError({ status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe('That code is wrong or expired.');
    expect(verifyCodeError({ status: 429, code: 'over_request_rate_limit' })).toMatch(/Wait a minute/);
  });
  it('price_changed folds into the basket; a stale hold is ignored by the body', () => {
    const held = heldFrom({ lines: [{ line: 1, ticketTypeId: 'b', newUnitPricePence: 1800 }], newTotalPence: 3800 }, { a: 2, b: 1 }, TYPES);
    expect(held.units).toEqual({ a: 1000, b: 1800 });
    const f = { types: TYPES, email: 'x@y.co', occurrenceId: null, origin: LIVE, pathname: '/event/e1', search: '', held };
    expect(buildPickerBody({ ...f, basket: { a: 2, b: 1 } }).expected_total_pence).toBe(3800);
    expect(buildPickerBody({ ...f, basket: { a: 2, b: 1 } }).lines[1].expected_unit_price_pence).toBe(1800);
    expect(buildPickerBody({ ...f, basket: { a: 1, b: 1 } }).expected_total_pence).toBe(2500);
  });
  it('date only, email, per class', () => {
    expect(dateOnly('Saturday 14 November, 9pm')).toBe('Saturday 14 November');
    expect(dateOnly('Sat 14 Nov at 9:30pm')).toBe('Sat 14 Nov');
    // 24-hour times, the shape the live header carries.
    expect(dateOnly('Wednesday 18 November at 19:15')).toBe('Wednesday 18 November');
    expect(dateOnly('Wednesday 18 November, 19:15')).toBe('Wednesday 18 November');
    expect(dateOnly('Wednesday 18 November')).toBe('Wednesday 18 November');
    expect(dateOnly(null)).toBeNull();
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(perLine(mk('x', '5 Classes', 6500))).toBe('£13 a class');
    expect(perLine(mk('x', 'Party', 1000))).toBeNull();
  });
  it('builds the multi-line basket body', () => {
    const b = buildPickerBody({ basket: { a: 1, b: 2 }, types: TYPES, email: ' x@y.co ', occurrenceId: 'o1', origin: 'https://s', pathname: '/event/e1', search: '' });
    expect(b.lines).toEqual([
      { ticket_type_id: 'a', quantity: 1, expected_unit_price_pence: 1000 },
      { ticket_type_id: 'b', quantity: 2, expected_unit_price_pence: 1500 },
    ]);
    expect(b.buyer_email).toBe('x@y.co');
    expect(b.cancel_url).toContain('tickets=cancelled');
    expect(b.cancel_url).toContain('occurrenceId=o1');
  });
});

describe('TicketPickerB1', () => {
  it('shows date only, disables Continue until something is picked, totals', async () => {
    mount();
    await screen.findByText('Full Experience');
    expect(screen.queryByText(/9pm/)).toBeNull();
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(true);
    add('Full Experience'); add('Full Experience');
    expect(screen.getByTestId('picker-total').textContent).toBe('£30');
    expect(screen.getByTestId('picker-count').textContent).toBe('2 tickets');
    expect(screen.getByText('Secure payment by Stripe.')).toBeTruthy();
  });
  it('free-only order: free button copy and no Stripe wording; a paid line brings it back', async () => {
    auth.user = { email: 'a@b.co' };
    mount('', [mk('f', 'Free Entry', 0), mk('b', 'Full Experience', 1500)]);
    await screen.findByText('Full Experience');
    add('Free Entry');
    expect(screen.getByTestId('picker-continue').textContent).toBe('Get my free tickets');
    expect(screen.queryByText('Secure payment by Stripe.')).toBeNull();
    add('Full Experience');
    expect(screen.getByTestId('picker-continue').textContent).toBe('Continue to Stripe');
    expect(screen.getByText('Secure payment by Stripe.')).toBeTruthy();
  });
  it('promo: empty code says what to do, with the double buzz', async () => {
    const vibrate = vi.fn(); vi.stubGlobal('navigator', { ...navigator, vibrate });
    mount();
    await screen.findByText('Full Experience');
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByTestId('picker-promo-msg').textContent).toBe('Type a code first, then tap Apply.');
    expect(vibrate).toHaveBeenCalledWith([40, 60, 40]);
    expect(rpc).not.toHaveBeenCalled();
  });
  it('promo: nothing picked yet asks for a ticket first (no RPC)', async () => {
    mount();
    await screen.findByText('Full Experience');
    applyCode('spring10');
    await waitFor(() => expect(screen.getByTestId('picker-promo-msg').textContent).toBe('Codes only take money off paid tickets. Pick one, or remove the code.'));
    expect(rpc).not.toHaveBeenCalled();
  });
  it('promo valid: stub row with code, minus amount, Remove; old total struck; one buzz', async () => {
    const vibrate = vi.fn(); vi.stubGlobal('navigator', { ...navigator, vibrate });
    rpc.mockResolvedValue(priced(3000, 600));
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience'); add('Full Experience');
    applyCode(' spring10 ');
    expect(screen.getByRole('button', { name: 'Checking\u2026' })).toBeTruthy();
    const stub = await screen.findByTestId('picker-promo-stub');
    expect(rpc.mock.calls).toEqual([askedFor('SPRING10', [['b', 2]])]);
    expect(stub.textContent).toContain('SPRING10');
    expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a36');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a324');
    expect(screen.getByTestId('picker-total-was').textContent).toBe('\u00a330');
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(30);
    expect(screen.queryByLabelText('Promo code')).toBeNull();
  });
  it('promo invalid: red reason copy, double buzz, no stub, Continue held back', async () => {
    const vibrate = vi.fn(); vi.stubGlobal('navigator', { ...navigator, vibrate });
    rpc.mockResolvedValue(refused('unknown_code', 1));
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('nope');
    await waitFor(() => expect(screen.getByTestId('picker-promo-msg').textContent).toBe("That code isn't recognised. Check the spelling and try again."));
    expect(vibrate).toHaveBeenCalledWith([40, 60, 40]);
    expect(screen.queryByTestId('picker-promo-stub')).toBeNull();
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a315');
    expect(screen.queryByTestId('picker-total-was')).toBeNull();
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('picker-blocked').textContent).toBe('Remove the promo code or try a different one.');
    // The control the blocked line points at is on screen, and it clears the code.
    fireEvent.click(screen.getByTestId('picker-promo-clear'));
    expect(screen.getByTestId('picker-promo-msg').textContent).toBe('');
    expect((screen.getByLabelText('Promo code') as HTMLInputElement).value).toBe('');
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(false);
  });
  it('promo remove: back to the empty box and the full total', async () => {
    rpc.mockResolvedValue(priced(1500, 150));
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-stub');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a313.50');
    fireEvent.click(screen.getByTestId('picker-promo-remove'));
    expect(screen.queryByTestId('picker-promo-stub')).toBeNull();
    expect((screen.getByLabelText('Promo code') as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a315');
  });
  it('promo re-validated when quantities change (one basket call; no buzz)', async () => {
    const vibrate = vi.fn(); vi.stubGlobal('navigator', { ...navigator, vibrate });
    rpc.mockResolvedValueOnce(priced(1500, 150)).mockResolvedValueOnce(priced(4000, 400));
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a31.50');
    add('Full Experience'); add('1 Class + Latin Party');
    await waitFor(() => expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a34'));
    expect(rpc.mock.calls).toEqual([askedFor('SAVE10', [['b', 1]]), askedFor('SAVE10', [['a', 1], ['b', 2]])]);
    // 1000 + 3000 - 400
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a336');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
  it('promo: a run of stepper taps is one re-price (debounced); free tickets only = refused with a way out', async () => {
    rpc.mockResolvedValue(priced(1500, 150));
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    rpc.mockClear();
    add('Full Experience'); add('Full Experience'); add('Full Experience');
    expect(screen.getByTestId('picker-promo-stub').textContent).toContain('Checking');
    await waitFor(() => expect(screen.queryByText('Checking\u2026')).toBeNull());
    expect(rpc.mock.calls).toEqual([askedFor('SAVE10', [['b', 4]])]);
  });
  it('promo: + then - inside the debounce restores the applied code (no stuck Checking)', async () => {
    rpc.mockResolvedValue(priced(1500, 150));
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    rpc.mockClear();
    add('Full Experience');
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Full Experience' }));
    await waitFor(() => expect(screen.queryByText('Checking…')).toBeNull());
    expect(screen.getByTestId('picker-promo-saving')).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });
  it('promo: + then - while a re-price is in flight re-prices (no stuck Checking)', async () => {
    rpc.mockResolvedValue(priced(1500, 150));
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    let release: (v: unknown) => void = () => {};
    rpc.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    add('Full Experience');
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2), { timeout: 3000 });
    add('Full Experience');
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Full Experience' }));
    release(priced(1500, 150));
    await waitFor(() => expect(screen.queryByText('Checking…')).toBeNull(), { timeout: 3000 });
    expect(screen.getByTestId('picker-promo-saving')).toBeTruthy();
  });
  it('promo: down to free tickets only, the code is refused and Remove the code frees Continue', async () => {
    rpc.mockResolvedValue(priced(1500, 150));
    live();
    mount('', [...TYPES, mk('f', 'Guest list', 0)]);
    await screen.findByText('Guest list');
    add('Full Experience'); add('Guest list');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Full Experience' }));
    await waitFor(() => expect(screen.getByTestId('picker-promo-msg').textContent).toBe('Codes only take money off paid tickets. Pick one, or remove the code.'));
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('picker-promo-clear'));
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(false);
  });
  it('B35: a cheap line that alone is under 30p does not refuse the basket; every sum is the reply\u2019s', async () => {
    auth.user = { email: 'me@x.co' };
    // The old way (each line on its own) is answered too: it refuses the cheap line.
    rpc.mockImplementation(async (fn: string, a: { p_lines: { ticket_type: string }[] }) => (fn === 'ticket_promo_basket_preview_v1' ? priced(1540, 770)
      : { data: a.p_lines.map((l) => ({ ...l, ok: true, data: l.ticket_type === 'q' ? { ok: false, reason: 'below_minimum' } : { ok: true, discount: 750, total: 750 } })), error: null }));
    api.postTicketCheckout.mockResolvedValue({ kind: 'error', reason: 'x', message: null });
    live();
    mount('', [...TYPES, mk('q', 'Cloakroom', 40)]);
    await screen.findByText('Cloakroom');
    add('Cloakroom'); add('Full Experience');
    applyCode('half');
    await screen.findByTestId('picker-promo-saving');
    expect(rpc.mock.calls).toEqual([askedFor('HALF', [['b', 1], ['q', 1]])]);
    expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a37.70');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a37.70');
    expect(screen.getByTestId('picker-total-was').textContent).toBe('\u00a315.40');
    pay();
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(api.postTicketCheckout.mock.calls[0][0]).toMatchObject({ expected_total_pence: 770, promo_code: 'HALF' });
  });
  it.each([
    ['the whole basket refused', () => Promise.resolve(refused('below_minimum')), /under 30p/],
    ['one line refused', () => Promise.resolve(refused('expired', 2)), /^That code has expired\.$/],
    ['no signal', () => Promise.reject(new TypeError('Failed to fetch')), /^Could not check the code\./],
    ['a server error', () => Promise.resolve({ data: null, error: { message: 'x' } }), /^Could not check the code\./],
  ])('B35 %s: the reason shows, the typed code and the basket stay', async (_n, reply, copy) => {
    rpc.mockImplementation((fn: string) => (fn === 'ticket_promo_basket_preview_v1' ? reply() : Promise.resolve({ data: [], error: null })));
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience'); add('1 Class + Latin Party');
    applyCode('save10');
    await waitFor(() => expect(screen.getByTestId('picker-promo-msg').textContent).toMatch(copy));
    expect((screen.getByLabelText('Promo code') as HTMLInputElement).value).toBe('SAVE10');
    expect(screen.getByTestId('picker-count').textContent).toBe('2 tickets');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a325');
  });
  it('B35: a reply for the basket before the change is ignored', async () => {
    let late: (v: unknown) => void = () => {};
    rpc.mockResolvedValueOnce(priced(1500, 150)).mockImplementationOnce(() => new Promise((r) => { late = r; })).mockResolvedValueOnce(priced(4500, 450));
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-saving');
    add('Full Experience');
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2), { timeout: 3000 });
    add('Full Experience');
    await waitFor(() => expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a34.50'), { timeout: 3000 });
    late(priced(3000, 300));
    await new Promise((r) => { setTimeout(r, 0); });
    expect(screen.getByTestId('picker-promo-saving').textContent).toBe('\u2212\u00a34.50');
    expect(screen.getByTestId('picker-total').textContent).toBe('\u00a340.50');
  });
  it('promo: a re-read list with a new price re-prices the applied code', () => {
    expect(pickerPromoKey({ b: 1 }, null, TYPES)).not.toBe(pickerPromoKey({ b: 1 }, null, [mk('b', 'Full Experience', 1800)]));
  });
  it('promo: the discounted total and the code go into the checkout body; a 409 code refusal lands in the box', async () => {
    auth.user = { email: 'me@x.co' };
    rpc.mockResolvedValue(priced(3000, 300));
    api.postTicketCheckout.mockResolvedValueOnce({ kind: 'error', reason: 'used_up', message: null });
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience'); add('Full Experience');
    applyCode('save10');
    await screen.findByTestId('picker-promo-stub');
    // Signed in: the bar says Continue to Stripe and pays at once.
    expect(screen.getByTestId('picker-continue').textContent).toBe('Continue to Stripe');
    fireEvent.click(screen.getByTestId('picker-continue'));
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalledTimes(1));
    expect(api.postTicketCheckout.mock.calls[0][0]).toMatchObject({
      lines: [{ ticket_type_id: 'b', quantity: 2, expected_unit_price_pence: 1500 }],
      expected_total_pence: 2700,
      promo_code: 'SAVE10',
    });
    await waitFor(() => expect(screen.getByTestId('picker-promo-msg').textContent).toBe('That code has been fully used.'));
    expect(screen.queryByTestId('picker-refusal')).toBeNull();
  });
  it('promo: free after discount follows the free path', async () => {
    auth.user = { email: 'me@x.co' };
    rpc.mockResolvedValue(priced(1000, 1000));
    api.postTicketCheckout.mockResolvedValue({ kind: 'free', orderId: '11111111-1111-4111-8111-111111111111' });
    live();
    mount();
    await screen.findByText('Full Experience');
    add('1 Class + Latin Party');
    applyCode('free100');
    await screen.findByTestId('picker-promo-stub');
    expect(screen.getByTestId('picker-total').textContent).toBe('Free');
    pay();
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/tickets/thanks?o=11111111-1111-4111-8111-111111111111&free=1'));
    expect(api.postTicketCheckout.mock.calls[0][0]).toMatchObject({ expected_total_pence: 0, promo_code: 'FREE100' });
  });
  it('signed out: email, code, then Stripe; account via OTP create', async () => {
    // hunt_w3_b45_fixed: the claims start once, and their never answering holds nothing up.
    finish.mockReset().mockReturnValue(new Promise(() => {}));
    sb.signInWithOtp.mockResolvedValue({ error: null });
    sb.verifyOtp.mockResolvedValue({ error: null });
    api.postTicketCheckout.mockResolvedValue({ kind: 'redirect', url: 'https://checkout.stripe.com/x', orderId: '11111111-1111-4111-8111-111111111111' });
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience'); add('1 Class + Latin Party'); add('1 Class + Latin Party');
    expect(screen.getByTestId('picker-total').textContent).toBe('£35');
    // The bar's Continue never waits for terms; the email card has a Terms of sale link, no tick box.
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByTestId('picker-blocked')).toBeNull();
    fireEvent.click(screen.getByTestId('picker-continue'));
    expect(screen.getByTestId('picker-card-summary').textContent).toBe('3 tickets\u00a335');
    const send = () => screen.getAllByRole('button', { name: 'Continue' }).pop() as HTMLButtonElement;
    expect(send().disabled).toBe(false);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByTestId('picker-terms-link').textContent).toBe('Terms of sale');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'bad' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Continue' }).pop()!);
    expect(await screen.findByText('Enter a valid email, like you@example.com.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'me@x.co' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Continue' }).pop()!);
    // Supabase emails an 8-digit code (OTP_CODE_LENGTH); a 6-box page could never take it (2026-11-30 buyer report).
    await screen.findByText('Enter the 8-digit code');
    expect(screen.getAllByLabelText(/^Digit \d+$/)).toHaveLength(8);
    expect(sb.signInWithOtp).toHaveBeenCalledWith({ email: 'me@x.co', options: { shouldCreateUser: true, emailRedirectTo: expect.stringContaining('/auth/callback?mode=tickets&returnTo=') } });
    expect(screen.getByText('Send a new code in 60s')).toBeTruthy();
    sb.verifyOtp.mockResolvedValueOnce({ error: { status: 403, code: 'otp_expired', message: 'Token has expired or is invalid' } });
    typeCode('00000000');
    await waitFor(() => expect(screen.getByTestId('code-error').textContent).toBe('That code is wrong or expired.'));
    typeCode('41802755');
    await waitFor(() => expect(sb.verifyOtp).toHaveBeenLastCalledWith({ email: 'me@x.co', token: '41802755', type: 'email' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/x'));
    await waitFor(() => expect(finish).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('picker-opening').textContent).toMatch(/Opening secure payment/);
    // The FULL wire body: the basket on screen, its expected prices and total, and no promo_code.
    expect(api.postTicketCheckout).toHaveBeenCalledTimes(1);
    expect(api.postTicketCheckout.mock.calls[0][0]).toEqual({
      buyer_email: 'me@x.co',
      success_url: `${LIVE}/tickets/thanks`,
      cancel_url: `${LIVE}/event/e1?tickets=cancelled`,
      lines: [
        { ticket_type_id: 'a', quantity: 2, expected_unit_price_pence: 1000 },
        { ticket_type_id: 'b', quantity: 1, expected_unit_price_pence: 1500 },
      ],
      expected_total_pence: 3500,
    });
    expect(Object.keys(api.postTicketCheckout.mock.calls[0][0])).not.toContain('promo_code');
  });
  it('code send rate limit shows the wait message', async () => {
    sb.signInWithOtp.mockResolvedValue({ error: { status: 429, code: 'over_email_send_rate_limit', message: 'rate' } });
    live();
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    fireEvent.click(screen.getByTestId('picker-continue'));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'me@x.co' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Continue' }).pop()!);
    expect(await screen.findByText('Too many codes were asked for. Wait a minute, then try again.')).toBeTruthy();
  });
  it('price_changed: re-reads prices, shows the new total, the confirm tap sends it', async () => {
    auth.user = { email: 'in@x.co' };
    live();
    api.postTicketCheckout
      .mockResolvedValueOnce({ kind: 'error', reason: 'price_changed', message: null, raw: { reason: 'price_changed', new_total_pence: 3200, lines: [{ line: 0, ticket_type_id: 'b', new_unit_price_pence: 1600 }] } })
      .mockResolvedValueOnce({ kind: 'redirect', url: 'https://checkout.stripe.com/y', orderId: '11111111-1111-4111-8111-111111111111' });
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience'); add('Full Experience');
    pay();
    expect((await screen.findByTestId('picker-refusal')).textContent).toMatch(/New total: £32/);
    expect(screen.getByTestId('picker-total').textContent).toBe('£32');
    expect(screen.getByTestId('picker-continue').textContent).toBe('Price changed, confirm');
    await waitFor(() => expect(api.fetchPublicTicketTypes).toHaveBeenCalledTimes(2));
    // The confirm tap sends the new price at once.
    fireEvent.click(screen.getByTestId('picker-continue'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/y'));
    const second = api.postTicketCheckout.mock.calls[1][0];
    expect(second.lines).toEqual([{ ticket_type_id: 'b', quantity: 2, expected_unit_price_pence: 1600 }]);
    expect(second.expected_total_pence).toBe(3200);
  });
  it('whole-order cap: + stops at 20 tickets with a calm note', async () => {
    live();
    mount();
    await screen.findByText('Full Experience');
    for (let i = 0; i < 15; i++) add('1 Class + Latin Party');
    for (let i = 0; i < 9; i++) add('Full Experience');
    expect(screen.getByTestId('picker-count').textContent).toBe('20 tickets');
    expect((screen.getByRole('button', { name: 'Add one Full Experience' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Add one 1 Class + Latin Party' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('picker-cap').textContent).toBe('20 tickets is the most for one order.');
  });
  it('a preview origin refuses before any email is asked', async () => {
    live('https://bachata-website-git-x.vercel.app');
    mount();
    await screen.findByText('Full Experience');
    add('Full Experience');
    expect((screen.getByTestId('picker-continue') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('picker-blocked').textContent).toMatch(/not on this preview/);
    fireEvent.click(screen.getByTestId('picker-continue'));
    expect(screen.queryByLabelText('Email address')).toBeNull();
  });
  it('signed in: no code step', async () => {
    auth.user = { email: 'in@x.co' };
    live();
    api.postTicketCheckout.mockResolvedValue({ kind: 'error', reason: 'sold_out', message: null });
    mount();
    await screen.findByText('Full Experience');
    add('1 Class + Latin Party');
    // Signed in: one tap on Continue to Stripe, no email card, no tick box, one Terms of sale link.
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getAllByText('Terms of sale')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('picker-continue'));
    expect(screen.queryByLabelText('Email address')).toBeNull();
    await waitFor(() => expect(api.postTicketCheckout).toHaveBeenCalled());
    expect(api.postTicketCheckout.mock.calls[0][0].buyer_email).toBe('in@x.co');
    expect(sb.signInWithOtp).not.toHaveBeenCalled();
    await screen.findByTestId('picker-refusal');
    // A stock refusal means the list is stale: it is read again.
    await waitFor(() => expect(api.fetchPublicTicketTypes).toHaveBeenCalledTimes(2));
  });
  it('cancel return keeps the basket and shows the note', async () => {
    sessionStorage.setItem('bc.pickerBasket.e1.', JSON.stringify({ b: 2 }));
    mount('?tickets=cancelled');
    await screen.findByText('Full Experience');
    expect(screen.getByTestId('picker-cancelled').textContent).toBe('Payment cancelled. You weren\u2019t charged.');
    expect(screen.getByTestId('picker-count').textContent).toBe('2 tickets');
  });
});

describe('TicketPickerB1 as a sheet (flags.eventSheetBar)', () => {
  let back: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { flags.eventSheetBar = true; back = vi.spyOn(window.history, 'back').mockImplementation(() => {}); });
  afterEach(() => { flags.eventSheetBar = false; back.mockRestore(); });
  const toEmail = () => { live(); add('Full Experience'); fireEvent.click(screen.getByTestId('picker-continue')); };
  const drag = (dy: number) => {
    const handle = screen.getByTestId('ticket-sheet-handle');
    fireEvent.pointerDown(handle, { clientY: 100 });
    fireEvent.pointerMove(handle, { clientY: 100 + dy });
    fireEvent.pointerUp(handle, { clientY: 100 + dy });
  };

  it('renders the dim backdrop and a white panel; the dialog keeps its role, label and z', async () => {
    mount();
    await screen.findByText('Full Experience');
    const outer = screen.getByTestId('ticket-picker-b1');
    expect(outer.getAttribute('role')).toBe('dialog');
    expect(outer.getAttribute('aria-modal')).toBe('true');
    expect(outer.getAttribute('aria-label')).toBe('Tickets');
    expect(outer.className).toContain('z-[65]');
    expect(outer.style.background).toBe('rgba(10, 18, 14, 0.55)');
    const panel = screen.getByTestId('ticket-sheet-panel');
    expect(panel.className).toContain('pb1-sheet');
    expect(panel.className).toContain('rounded-t-[16px]');
    expect(panel.className).toContain('max-w-[430px]');
    expect(document.querySelector('style')?.textContent).toContain('10dvh');
    expect(document.querySelector('style')?.textContent).toContain('prefers-reduced-motion:reduce){.pb1-sheet{animation:none}');
  });
  it('backdrop tap on the pick stage goes back once; a tap inside the panel does not', async () => {
    mount();
    await screen.findByText('Full Experience');
    fireEvent.click(screen.getByTestId('ticket-sheet-panel'));
    expect(back).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('ticket-picker-b1'));
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('backdrop tap on the email stage does nothing and the typed email stays; no handle there', async () => {
    mount();
    await screen.findByText('Full Experience');
    toEmail();
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'dancer@example.com' } });
    expect(screen.queryByTestId('ticket-sheet-handle')).toBeNull();
    fireEvent.click(screen.getByTestId('ticket-picker-b1'));
    expect(back).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe('dancer@example.com');
    expect(sessionStorage.length === 0 || !JSON.stringify({ ...sessionStorage }).includes('dancer@example.com')).toBe(true);
  });
  it(`drag down more than ${SHEET_DRAG_CLOSE_PX}px on the pick stage goes back; less snaps back`, async () => {
    mount();
    await screen.findByText('Full Experience');
    drag(SHEET_DRAG_CLOSE_PX - 20);
    expect(back).not.toHaveBeenCalled();
    expect(screen.getByTestId('ticket-sheet-panel').style.transform).toBe('');
    drag(SHEET_DRAG_CLOSE_PX + 20);
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('an interrupted drag (pointercancel) past the threshold does not close', async () => {
    mount();
    await screen.findByText('Full Experience');
    const handle = screen.getByTestId('ticket-sheet-handle');
    fireEvent.pointerDown(handle, { clientY: 100 });
    fireEvent.pointerMove(handle, { clientY: 100 + SHEET_DRAG_CLOSE_PX + 40 });
    fireEvent.pointerCancel(handle, { clientY: 100 + SHEET_DRAG_CLOSE_PX + 40 });
    expect(back).not.toHaveBeenCalled();
    expect(screen.getByTestId('ticket-sheet-panel').style.transform).toBe('');
  });
  it('backdrop click then Back click goes back once', async () => {
    mount();
    await screen.findByText('Full Experience');
    fireEvent.click(screen.getByTestId('ticket-picker-b1'));
    fireEvent.click(screen.getByTestId('tickets-back'));
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('drag-close then Back click goes back once', async () => {
    mount();
    await screen.findByText('Full Experience');
    drag(SHEET_DRAG_CLOSE_PX + 20);
    fireEvent.click(screen.getByTestId('tickets-back'));
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('pointer down on Back, drift 6px, up: Back fires once and the panel never drags away', async () => {
    mount();
    await screen.findByText('Full Experience');
    const b = screen.getByTestId('tickets-back');
    fireEvent.pointerDown(b, { clientY: 100 });
    fireEvent.pointerMove(b, { clientY: 106 });
    expect(screen.getByTestId('ticket-sheet-panel').style.transform).toBe('translateY(6px)');
    fireEvent.pointerUp(b, { clientY: 106 });
    fireEvent.click(b); // no capture below the threshold, so the native click closes
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('ticket-sheet-panel').style.transform).toBe('');
  });
  describe('Back-start gesture closes only on a near-start primary release', () => {
    const backGesture = async (moveY: number, opts: { button?: number; upX?: number } = {}) => {
      mount();
      await screen.findByText('Full Experience');
      const b = screen.getByTestId('tickets-back');
      b.setPointerCapture = vi.fn();
      fireEvent.pointerDown(b, { clientY: 100, clientX: 50, button: opts.button ?? 0 });
      fireEvent.pointerMove(b, { clientY: 100 + moveY, clientX: 50 });
      fireEvent.pointerUp(b, { clientY: 100 + moveY, clientX: opts.upX ?? 50, button: opts.button ?? 0 });
    };
    it('tap (0px) closes once', async () => { await backGesture(0); fireEvent.click(screen.getByTestId('tickets-back')); expect(back).toHaveBeenCalledTimes(1); });
    it('drift 15px down then up closes once', async () => { await backGesture(15); expect(back).toHaveBeenCalledTimes(1); });
    it(`drift past ${SHEET_BACK_DRIFT_PX}px then release does not close`, async () => { await backGesture(40); expect(back).not.toHaveBeenCalled(); });
    it('upward drag 30px does not close', async () => { await backGesture(-30); expect(back).not.toHaveBeenCalled(); });
    it('sideways slide-away does not close', async () => { await backGesture(15, { upX: 120 }); expect(back).not.toHaveBeenCalled(); });
    it('button 2 does not close', async () => { await backGesture(15, { button: 2 }); expect(back).not.toHaveBeenCalled(); });
    it('100px drag from Back closes once', async () => { await backGesture(100); expect(back).toHaveBeenCalledTimes(1); });
  });
  it('Back: a 3px wobble then the click goes back once', async () => {
    mount();
    await screen.findByText('Full Experience');
    const b = screen.getByTestId('tickets-back');
    fireEvent.pointerDown(b, { clientY: 100 });
    fireEvent.pointerMove(b, { clientY: 103 });
    fireEvent.pointerUp(b, { clientY: 103 });
    fireEvent.click(b);
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('flag off: the outer box is the full white page, no panel, no handle', async () => {
    flags.eventSheetBar = false;
    mount();
    await screen.findByText('Full Experience');
    const outer = screen.getByTestId('ticket-picker-b1');
    expect(outer.className).toBe('fixed inset-0 z-[65] flex flex-col');
    expect(outer.getAttribute('style')).toBe('background: rgb(255, 255, 255); color: rgb(23, 33, 28);');
    expect(outer.firstElementChild?.tagName).toBe('STYLE');
    expect(outer.children[1]?.className).toBe('mx-auto flex min-h-0 w-full max-w-[430px] flex-1 flex-col');
    expect(screen.queryByTestId('ticket-sheet-panel')).toBeNull();
    expect(screen.queryByTestId('ticket-sheet-handle')).toBeNull();
    fireEvent.click(outer);
    expect(back).not.toHaveBeenCalled();
  });
});
