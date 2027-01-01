// @vitest-environment jsdom
/** The profile reminder email's stop page: opening it calls nothing, only its button does. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ rpc: vi.fn(), seo: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/seo', () => ({ useSeo: h.seo }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import StopProfileReminders from '../StopProfileReminders';
import { entryTypeOf } from '@/lib/joinAsk';

const page = (at: string) => <MemoryRouter initialEntries={[at]}><StopProfileReminders /></MemoryRouter>;
const LINK = '/stop-profile-reminders?t=tok%2B1';
const FAILED = 'That did not work. Check your connection and try again.';
const button = () => screen.getByRole('button', { name: 'Stop profile reminders' }) as HTMLButtonElement;
const heading = () => screen.getByRole('heading').textContent;

beforeEach(() => { h.seo.mockReset(); h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null }); });
afterEach(cleanup);

it('opening and reloading ask the question and call nothing', () => {
  for (let i = 0; i < 2; i += 1) {
    render(page(LINK));
    expect(heading()).toBe('Stopreminders?');
    expect(screen.getByText('We emailed you about your dancer profile.')).toBeTruthy();
    expect(screen.getByText('Ticket emails and sign-in emails still arrive.')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(button().disabled).toBe(false);
    cleanup();
  }
  expect(h.rpc).not.toHaveBeenCalled();
});

it('before the page is ready: Loading, no button', () => {
  const html = renderToString(page(LINK));
  expect(html).toContain('Loading');
  expect(html).not.toContain('<button');
});

it('kept out of search, and its address is never saved', () => {
  render(page(LINK));
  expect(h.seo).toHaveBeenCalledWith(expect.objectContaining({ noindex: true }));
  expect(entryTypeOf('/stop-profile-reminders')).toBe('token');
});

it('stopped, with the token as the email sent it; pressing again answers stopped too', async () => {
  for (let i = 1; i <= 2; i += 1) {
    render(page(LINK));
    fireEvent.click(button());
    await screen.findByRole('heading', { name: 'Stopped' });
    expect(screen.getByText('You will get no more profile reminders. Ticket emails and sign-in emails still arrive.')).toBeTruthy();
    expect(h.rpc).toHaveBeenCalledTimes(i);
    expect(h.rpc).toHaveBeenLastCalledWith('profile_chase_stop_v1', { p_token: 'tok+1' });
    cleanup();
  }
});

it('a double tap calls once and the button waits', async () => {
  let answer: (v: unknown) => void = () => undefined;
  h.rpc.mockReturnValue(new Promise((r) => { answer = r; }));
  render(page(LINK));
  const b = button();
  act(() => { b.click(); b.click(); });
  expect(button().disabled).toBe(true);
  expect(h.rpc).toHaveBeenCalledTimes(1);
  await act(async () => answer({ data: { ok: true }, error: null }));
  expect(heading()).toBe('Stopped');
});

it.each(['/stop-profile-reminders', '/stop-profile-reminders?t=', '/stop-profile-reminders?t=%20'])('%s: no token, plain words, nothing to press', (at) => {
  render(page(at));
  expect(heading()).toBe('This link does not work');
  expect(screen.getByText('Use Unsubscribe in your email app, next to our name.')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
  expect(h.rpc).not.toHaveBeenCalled();
});

it.each([
  ['no signal', () => h.rpc.mockRejectedValueOnce(new Error('Failed to fetch'))],
  ['a server error', () => h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })],
  ['an ok that came with an error', () => h.rpc.mockResolvedValueOnce({ data: { ok: true }, error: { message: 'boom' } })],
  ['ok false', () => h.rpc.mockResolvedValueOnce({ data: { ok: false }, error: null })],
  ['an empty answer', () => h.rpc.mockResolvedValueOnce({ data: null, error: null })],
])('%s: never Stopped; the words, and the button works again', async (_n, breakIt) => {
  breakIt();
  render(page(LINK));
  fireEvent.click(button());
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(FAILED));
  expect(screen.queryByText('Stopped')).toBeNull();
  expect(button().disabled).toBe(false);
  fireEvent.click(button());
  await screen.findByRole('heading', { name: 'Stopped' });
  expect(screen.queryByRole('alert')).toBeNull();
});

describe('stalled connection', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const pass = () => act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
  const hold = () => {
    const answer: Array<(v: unknown) => void> = [];
    h.rpc.mockImplementation(() => new Promise((r) => { answer.push(r); }));
    render(page(LINK));
    return async (i: number, ok: boolean) => { await act(async () => { answer[i]({ data: { ok }, error: null }); }); };
  };

  it('the failure line and the button come back; a late success still counts', async () => {
    const answer = hold();
    fireEvent.click(button());
    await pass();
    expect(screen.getByRole('alert').textContent).toBe(FAILED);
    expect(button().disabled).toBe(false);
    expect(h.rpc).toHaveBeenCalledTimes(1);
    await answer(0, true);
    expect(heading()).toBe('Stopped');
  });

  it('a late failure from the first try does not disturb the second', async () => {
    const answer = hold();
    fireEvent.click(button());
    await pass();
    fireEvent.click(button());
    await answer(0, false);
    expect(button().disabled).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    await answer(1, true);
    expect(heading()).toBe('Stopped');
  });
});

it('another link starts from the question again', async () => {
  let go: ReturnType<typeof useNavigate> = () => undefined;
  const Grab = () => { go = useNavigate(); return null; };
  render(<MemoryRouter initialEntries={[LINK]}><Grab /><StopProfileReminders /></MemoryRouter>);
  fireEvent.click(button());
  await screen.findByRole('heading', { name: 'Stopped' });
  act(() => { void go('/stop-profile-reminders?t=other'); });
  expect(button().disabled).toBe(false);
  expect(screen.queryByText('Stopped')).toBeNull();
});
