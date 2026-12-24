// @vitest-environment jsdom
// "Choose another night": the signed-in winner lands on the list, not on "You won!".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', is_anonymous: false }, isLoading: false }) }));
vi.mock('@/hooks/useRaffleBoard', () => ({ fetchRaffleBoard: () => Promise.resolve({ poolCount: 0 }) }));

import RaffleWin from '@/pages/RaffleWin';

const claim = { data: { ok: true, win: { id: 'w1', state: 'contacted' }, open_nights: [{ occurrence_id: 'n2', title: 'Friday Fiesta', start_local: '2027-01-15T21:00' }], first_name: 'Ana' }, error: null };
const open = (url: string) => {
  rpc.mockImplementation(async (fn: string) => (fn === 'raffle_win_claim_link_v1' ? claim : { data: null, error: null }));
  render(<MemoryRouter initialEntries={[url]}><RaffleWin /></MemoryRouter>);
};
afterEach(cleanup);

describe('pick again', () => {
  it('?again=1 opens the pick list', async () => {
    open('/?again=1');
    expect(await screen.findByRole('button', { name: 'Lock this night' })).toBeTruthy();
  });
  it('without it the first screen is as today', async () => {
    open('/');
    await screen.findByText(/You won/);
    expect(screen.queryByRole('button', { name: 'Lock this night' })).toBeNull();
  });
});
