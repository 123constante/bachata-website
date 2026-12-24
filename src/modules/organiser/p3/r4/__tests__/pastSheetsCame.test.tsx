// @vitest-environment jsdom
/** "Did <name> come?" on a past night. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { parseRead } from '../../events/raffle/raffleModel';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock('../../dash/pastNights', () => ({ fetchNightCount: async () => ({ cameIn: 41, ticketsSold: 58 }) }));

import { PastDateSheet } from '../PastSheets';

const ana = { first_name: 'Ana', win_id: 'w1', came: null, scanned: false };
const read = (night: object, canEdit = true) => ({ ok: true, series_id: 's1', can_edit: canEdit, nights: [{ occurrence_id: 'o1', date: '2026-12-17', chip: 'past', ...night }] });
let save: () => Promise<{ data: unknown; error: unknown }>;
const show = (data: object) => {
  rpc.mockImplementation((fn: string) => (fn === 'raffle_organiser_came_v1' ? save() : Promise.resolve({ data, error: null })));
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><PastDateSheet d={{ seriesId: 's1', date: '2026-12-17', occ: 'o1' }} onClose={() => {}} /></MemoryRouter></QueryClientProvider>);
};
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'raffle_organiser_came_v1');
const yes = () => screen.getByRole('button', { name: 'Yes' }) as HTMLButtonElement;
const no = () => screen.getByRole('button', { name: 'No' }) as HTMLButtonElement;

beforeEach(() => { rpc.mockReset(); save = async () => ({ data: { status: 'saved' }, error: null }); });
afterEach(cleanup);

it('asks nothing until the server sends win_id', () => {
  const r = parseRead(read({ winner: { first_name: 'Ana' } }));
  expect(r.kind === 'ok' && r.read.nights[0].winners).toBeUndefined();
});

describe('past night', () => {
  it('asks, saves with both ids once on a double tap, and the answer can be changed', async () => {
    let release: () => void = () => {};
    save = () => new Promise((r) => { release = () => r({ data: { status: 'saved' }, error: null }); });
    show(read({ winner: ana }));
    expect(await screen.findByText('Did Ana come?')).toBeTruthy();
    expect(screen.getByTestId('pst-why').textContent).toBe('This event is over, so its details can\u2019t be changed.');
    fireEvent.click(yes()); fireEvent.click(yes());
    expect(saves()).toEqual([['raffle_organiser_came_v1', { p_win_id: 'w1', p_occurrence_id: 'o1', p_came: true }]]);
    await act(async () => release());
    expect((await screen.findByRole('status')).textContent).toBe('Saved. You can change it.');
    expect(yes().getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(no());
    await act(async () => release());
    await waitFor(() => expect(no().getAttribute('aria-pressed')).toBe('true'));
    expect(saves()[1][1]).toMatchObject({ p_came: false });
  });
  it.each([{ data: null, error: { message: 'net' } }, { data: { status: 'view_only' }, error: null }])('failed save keeps the old answer: %o', async (reply) => {
    save = async () => reply;
    show(read({ winner: { ...ana, came: 'no' } }));
    await screen.findByText('Did Ana come?');
    fireEvent.click(yes());
    expect((await screen.findByRole('alert')).textContent).toBe('That did not save. Try again.');
    expect(no().getAttribute('aria-pressed')).toBe('true');
    expect(yes().getAttribute('aria-pressed')).toBe('false');
  });
  it('two winners: one question, one scanned', async () => {
    show(read({ winners: [ana, { first_name: 'Ben', win_id: 'w2', came: null, scanned: true }] }));
    expect(await screen.findByText('Ben came.')).toBeTruthy();
    expect(screen.getByText('Scanned at the door.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Yes' })).toHaveLength(1);
  });
  it('no-show winner is only in winners[]: the tile still shows', async () => {
    show(read({ winner: null, winners: [ana] }));
    expect((await screen.findByTestId('pst-winner')).textContent).toBe('AnaRaffle winner');
  });
  it('view only: greyed with the reason', async () => {
    show(read({ winner: ana }, false));
    expect(await screen.findByText('View only: ask the owner.')).toBeTruthy();
    expect(yes().disabled).toBe(true);
    expect(no().disabled).toBe(true);
  });
  it('cancelled night: no question', async () => {
    show(read({ winner: ana, chip: 'cancelled' }));
    expect(await screen.findByText('This event was cancelled.')).toBeTruthy();
    expect(screen.queryByTestId('pst-did-come')).toBeNull();
  });
});
