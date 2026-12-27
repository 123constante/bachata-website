// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ send: vi.fn(), types: { data: [] as unknown[] | undefined, isLoading: false }, newLayout: false }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => h.send }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../tickets/data', async (orig) => ({ ...((await orig()) as object), useSeriesTypes: () => h.types, useSummary: () => ({ data: undefined }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.newLayout : ['organiserLookNight', 'waysInV2'].includes(k as string) ? true : t[k as string]) }) };
});
import { EditorV2 } from '../EditorV2';
import { V2Toasts } from '../V2Toast';

const date = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T19:00:00+00:00` });
const ws = (series: object = {}) => ({
  series: { id: 's1', version: 3, format: 'course', name: 'Beginners', lifecycle_status: 'live', passes: [], recurrence_rule: null, default_ticket_url: null, ...series },
  dates: ['2099-01-06', '2099-01-13', '2099-01-20', '2099-01-27'].map((d, i) => date(`o${i}`, d)), organiserIds: ['org'], musicStyles: [], gallery: [], program: [],
}) as unknown as EventWorkspace;
const at = (w: EventWorkspace) => {
  const router = createMemoryRouter([{ path: '/e', element: <EditorV2 ws={w} /> }, { path: '*', element: <p>other page</p> }], { initialEntries: ['/home', '/e?tab=every'], initialIndex: 1 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};
const box = () => screen.getByTestId('fact-price');
const openPage = async () => { fireEvent.click(within(box()).getByRole('button')); return screen.findByRole('dialog', { name: 'Price and joining' }); };
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
beforeEach(() => { h.send.mockReset().mockResolvedValue({ version: 4 }); h.types = { data: [], isLoading: false }; h.newLayout = false; localStorage.clear(); });
afterEach(cleanup);

describe('Price and joining on the edit screen', () => {
  it('the box asks for the price, opens the full page, and one save sends one upsert', async () => {
    at(ws());
    expect(box().textContent).toContain('Add the price');
    expect(box().textContent).toContain('Booked with you');
    await openPage();
    type('Whole course', '64');
    type('One class', '9.50');
    fireEvent.click(screen.getByLabelText('Yes, for the first few classes'));
    expect(screen.getByTestId('cb-preview').textContent).toContain('\u00a39.50');
    expect(screen.getByTestId('cb-dirty').textContent).toBe('Not saved yet.');
    fireEvent.click(screen.getByTestId('cb-save'));
    expect((screen.getByTestId('cb-save') as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send.mock.calls[0][1]).toBe(3);
    const { payload } = h.send.mock.calls[0][0];
    expect(payload.default_passes.map((p: { kind: string; price: number }) => [p.kind, p.price])).toEqual([['one_class', 9.5], ['course', 64]]);
    expect(payload.late_join).toEqual({ rule: 'upto', up_to: 2 });
    expect(screen.getByTestId('v2-toast').textContent).toContain('Saved. Your page shows it now.');
    expect(localStorage.length).toBe(0);
  });
  it('the new event page layout has the drawn Price box that opens the same page; its Tickets chip still opens Tickets', async () => {
    h.newLayout = true;
    at(ws());
    const row = box();
    expect(row.textContent).toContain('Add the price');
    expect(row.textContent).toContain('Booked with you');
    fireEvent.click(row.querySelector('button')!);
    expect(await screen.findByRole('dialog', { name: 'Price and joining' })).toBeTruthy();
    cleanup();
    at(ws({ format: 'recurring' }));
    expect(screen.queryByTestId('fact-price')).toBeNull();
  });
  it('a bad price sends nothing and says what to type', async () => {
    at(ws());
    await openPage();
    type('Whole course', 'sixty');
    fireEvent.click(screen.getByTestId('cb-save'));
    expect(screen.getByRole('alert').textContent).toMatch(/^Type a price from 0 to 999/);
    expect(h.send).not.toHaveBeenCalled();
  });
  it('a failed save keeps everything typed; a retry sends the same command', async () => {
    h.send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    at(ws());
    await openPage();
    type('Whole course', '64');
    fireEvent.click(screen.getByTestId('cb-save'));
    expect((await screen.findByTestId('cb-problem')).textContent).toBe('Not saved. Check your connection and try again. What you typed is still here.');
    expect((screen.getByLabelText('Whole course') as HTMLInputElement).value).toBe('64');
    fireEvent.click(screen.getByTestId('cb-save'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(2));
    expect(h.send.mock.calls[1][0]).toEqual(h.send.mock.calls[0][0]);
    expect(h.send.mock.calls[1][2]).toBe(h.send.mock.calls[0][2]);
  });
  it('Back returns to the edit screen with the draft kept, and an untouched save sends nothing', async () => {
    const router = at(ws());
    await openPage();
    type('One class', '10');
    await act(async () => { await router.navigate(-1); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await openPage();
    expect((screen.getByLabelText('One class') as HTMLInputElement).value).toBe('10');
    type('One class', '');
    fireEvent.click(screen.getByTestId('cb-save'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(h.send).not.toHaveBeenCalled();
  });
  it('Back while a save runs: the answer never leaves the editor, and a failure is still said', async () => {
    for (const fails of [false, true]) {
      let answer = () => undefined as void;
      h.send.mockImplementationOnce(() => new Promise((ok, no) => { answer = () => (fails ? no(new TypeError('Failed to fetch')) : ok({ version: 4 })); }));
      const router = at(ws());
      await openPage();
      type('Whole course', '64');
      fireEvent.click(screen.getByTestId('cb-save'));
      expect((screen.getByLabelText('Whole course') as HTMLInputElement).disabled).toBe(true);
      await act(async () => { await router.navigate(-1); });
      await act(async () => { answer(); });
      expect((await screen.findByTestId('v2-toast')).textContent).toContain(fails ? 'The price was not saved' : 'Saved. Your page shows it now.');
      await act(async () => { await new Promise((r) => { setTimeout(r, 50); }); });
      expect(router.state.location.pathname).toBe('/e');
      expect(screen.queryByRole('dialog')).toBeNull();
      cleanup();
    }
    expect(localStorage.length).toBe(1);
  });
  it('the link sheet opens above; Escape closes only it and the typed price stays', async () => {
    at(ws());
    await openPage();
    type('Whole course', '64');
    fireEvent.click(screen.getByText('Add a booking link'));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect((screen.getByLabelText('Whole course') as HTMLInputElement).value).toBe('64');
  });
  it('drop-in: no late question. Team-set list: no price fields', async () => {
    at(ws({ signup_rule: 'drop_in', passes: [{ id: '11111111-1111-4111-8111-111111111111', name: 'x', price: 50, kind: 'course', tier: 'a' }] }));
    await openPage();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByLabelText('Whole course')).toBeNull();
    expect(screen.getByText(/team set these prices/)).toBeTruthy();
  });
  it('a course with our own tickets, and one whose tickets could not be read, keep the Tickets screen', async () => {
    for (const data of [[{ id: 't1', status: 'on_sale', occurrenceId: null }], undefined]) {
      h.types = { data, isLoading: false };
      at(ws());
      expect(box().textContent).not.toContain('Add the price');
      fireEvent.click(within(box()).getByRole('button'));
      expect(await screen.findByText('other page')).toBeTruthy();
      cleanup();
    }
  });
  it('while the tickets are read the box waits: no page, no guess', () => {
    h.types = { data: undefined, isLoading: true };
    const router = at(ws());
    fireEvent.click(within(box()).getByRole('button'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe('/e');
  });
  it('a weekly class is unchanged: its Price box still opens Tickets', async () => {
    at(ws({ format: 'recurring' }));
    expect(box().textContent).not.toContain('Add the price');
    fireEvent.click(within(box()).getByRole('button'));
    expect(await screen.findByText('other page')).toBeTruthy();
  });
});

describe('two toasts (P782)', () => {
  it('a long message never hides Undo', () => {
    const undo = vi.fn();
    const done = vi.fn();
    render(<V2Toasts message={{ seq: 1, text: 'Class 3 is back', long: true }} onMessageDone={vi.fn()} toast={{ seq: 9, text: 'Saved', onUndo: undo }} onToastDone={done} />);
    expect(screen.getAllByTestId('v2-toast').map((t) => t.textContent)).toEqual(['Class 3 is back', 'SavedUndo']);
    fireEvent.click(screen.getByTestId('v2-toast-undo'));
    expect(undo).toHaveBeenCalledTimes(1);
  });
  it('a plain saved toast still gives way to the message', () => {
    render(<V2Toasts message={{ seq: 1, text: 'Added' }} onMessageDone={vi.fn()} toast={{ seq: 9, text: 'Saved' }} onToastDone={vi.fn()} />);
    expect(screen.getByTestId('v2-toast').textContent).toBe('Added');
  });
});
