// @vitest-environment jsdom
/** Stop emails: opening changes nothing; only the button asks the server. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));
import StopEmailsPage from '../StopEmailsPage';

const show = (q = '?t=tok') => render(<MemoryRouter initialEntries={[`/party-chat/stop-emails${q}`]}><StopEmailsPage /></MemoryRouter>);
afterEach(() => { cleanup(); rpc.mockReset(); });

it.each([
  [{ ok: true, already: false }, 'Emails stopped for tonight'],
  [{ ok: true, already: true }, 'Already stopped'],
  [{ ok: false, error: 'link_old' }, 'That night is over'],
  [{ ok: false, error: 'link_bad' }, 'This link does not work'],
])('%j says %s, after one call for a double tap', async (data, words) => {
  rpc.mockResolvedValue({ data, error: null });
  show();
  expect(rpc).not.toHaveBeenCalled();
  const b = screen.getByTestId('stop-emails-go');
  act(() => { b.click(); b.click(); });
  expect(await screen.findByRole('heading', { name: words })).toBeTruthy();
  expect(rpc.mock.calls).toEqual([['party_meetup_stop_v1', { p_token: 'tok' }]]);
});
it('no answer: says so and the button still works', async () => {
  rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
  show();
  fireEvent.click(screen.getByTestId('stop-emails-go'));
  await screen.findByRole('alert');
  expect((screen.getByTestId('stop-emails-go') as HTMLButtonElement).disabled).toBe(false);
});
it('no token: a bad link, nothing asked', () => {
  show('');
  expect(screen.getByRole('heading', { name: 'This link does not work' })).toBeTruthy();
  expect(rpc).not.toHaveBeenCalled();
});
