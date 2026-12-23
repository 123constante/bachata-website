// @vitest-environment jsdom
/** The "Stop these emails" page (spec cases 52 to 57): opening it calls nothing, only its button does. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import StopPhotoEmails from '../StopPhotoEmails';

const page = (at: string) => <MemoryRouter initialEntries={[at]}><StopPhotoEmails /></MemoryRouter>;
const LINK = '/stop-photo-emails?t=tok%2B1';
const FAILED = 'That did not work. Check your connection and try again.';
const button = () => screen.getByRole('button') as HTMLButtonElement;
const says = (heading: string) => screen.findByRole('heading', { name: heading });

beforeEach(() => { h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null }); });
afterEach(cleanup);

it('asks first; opening and reloading stop nothing', async () => {
  render(page(LINK));
  await says('Stop photo emails?');
  expect(screen.getByText('Ticket emails and sign-in emails still arrive.')).toBeTruthy();
  cleanup();
  render(page(LINK));
  await says('Stop photo emails?');
  expect(h.rpc).not.toHaveBeenCalled();
});

it('before the page is ready: Loading, no button', () => {
  const html = renderToString(page(LINK));
  expect(html).toContain('Loading...');
  expect(html).not.toContain('<button');
});

it('stopped, with the token as the email sent it; a repeat answers stopped too', async () => {
  for (let i = 1; i <= 2; i += 1) {
    render(page(LINK));
    fireEvent.click(button());
    await says('Stopped');
    expect(screen.getByText('You will get no more photo emails. Ticket emails and sign-in emails still arrive.')).toBeTruthy();
    expect(h.rpc.mock.calls).toHaveLength(i);
    expect(h.rpc).toHaveBeenLastCalledWith('photo_nudge_stop_v1', { p_token: 'tok+1' });
    cleanup();
  }
});

it('a double tap calls once; slow phone: the button waits', async () => {
  let answer: (v: unknown) => void = () => undefined;
  h.rpc.mockReturnValue(new Promise((r) => { answer = r; }));
  render(page(LINK));
  const b = button();
  act(() => { b.click(); b.click(); });
  expect(button().textContent).toBe('Stopping...');
  expect(button().disabled).toBe(true);
  expect(h.rpc).toHaveBeenCalledTimes(1);
  await act(async () => answer({ data: { ok: true }, error: null }));
  await says('Stopped');
});

it.each(['/stop-photo-emails', '/stop-photo-emails?t=', '/stop-photo-emails?t=%20'])('%s: no token, plain words, no button', async (at) => {
  render(page(at));
  await says('This link does not work');
  expect(screen.getByText('Open the link from the email again.')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  expect(h.rpc).not.toHaveBeenCalled();
});

it('a bad or old link: plain words after the tap', async () => {
  h.rpc.mockResolvedValue({ data: { ok: false, reason: 'link_not_valid' }, error: null });
  render(page(LINK));
  fireEvent.click(button());
  await says('This link does not work');
});

it.each([
  ['no signal', () => h.rpc.mockRejectedValueOnce(new Error('Failed to fetch'))],
  ['a server error', () => h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })],
  ['an answer we do not know', () => h.rpc.mockResolvedValueOnce({ data: null, error: null })],
])('%s: words, the button stays and works again', async (_n, breakIt) => {
  breakIt();
  render(page(LINK));
  fireEvent.click(button());
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(FAILED));
  expect(button().textContent).toBe('Stop these emails');
  fireEvent.click(button());
  await says('Stopped');
  expect(screen.queryByRole('alert')).toBeNull();
});
