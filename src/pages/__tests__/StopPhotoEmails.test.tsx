// @vitest-environment jsdom
/** The reminder emails' stop page (bring-back drawing): opening it calls nothing, only its two buttons do. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const LAST = `${LINK}&last=1`;
const FAILED = 'That did not work. Check your connection and try again.';
const stop = () => screen.getByTestId('stop-all') as HTMLButtonElement;
const snooze = () => screen.queryByTestId('stop-snooze') as HTMLButtonElement | null;
const says = (heading: RegExp | string) => screen.findByRole('heading', { name: heading });
const no = (reason: string) => ({ data: { ok: false, reason }, error: null });

beforeEach(() => { h.rpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null }); });
afterEach(cleanup);

it('pause first; opening and reloading change nothing', async () => {
  for (let i = 0; i < 2; i += 1) {
    render(page(LINK));
    await says(/Need a\s*break\?/);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Remind me next month', 'Stop all reminders']);
    expect(screen.getByText('Ticket emails and sign-in emails still arrive.')).toBeTruthy();
    cleanup();
  }
  expect(h.rpc).not.toHaveBeenCalled();
});

it('from the third email: stop only', async () => {
  render(page(LAST));
  await says(/Stop\s*reminders\?/);
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Stop all reminders']);
});

it('before the page is ready: Loading, no button', () => {
  const html = renderToString(page(LINK));
  expect(html).toContain('Loading');
  expect(html).not.toContain('<button');
});

it('stopped, with the token as the email sent it; a repeat answers stopped too', async () => {
  for (let i = 1; i <= 2; i += 1) {
    render(page(LINK));
    fireEvent.click(stop());
    await says('Stopped');
    expect(screen.getByText('You will get no more profile reminders. Ticket emails and sign-in emails still arrive.')).toBeTruthy();
    expect(h.rpc).toHaveBeenCalledTimes(i);
    expect(h.rpc).toHaveBeenLastCalledWith('photo_nudge_stop_v1', { p_token: 'tok+1' });
    cleanup();
  }
});

it('snoozed, and a repeat says the same', async () => {
  h.rpc.mockResolvedValue({ data: { ok: true, reason: 'queued' }, error: null });
  for (let i = 0; i < 2; i += 1) {
    render(page(LINK));
    fireEvent.click(snooze()!);
    await says('See you next month');
    expect(h.rpc).toHaveBeenLastCalledWith('photo_nudge_snooze_v1', { p_token: 'tok+1' });
    cleanup();
  }
});

it('snooze already used: the stop-only page, not the connection line, and stop still works', async () => {
  h.rpc.mockResolvedValueOnce(no('used_up'));
  render(page(LINK));
  fireEvent.click(snooze()!);
  await says(/Stop\s*reminders\?/);
  expect(snooze()).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(stop());
  await says('Stopped');
});

it('snooze after a stop: Stopped, not the connection line', async () => {
  h.rpc.mockResolvedValueOnce(no('stopped'));
  render(page(LINK));
  fireEvent.click(snooze()!);
  await says('Stopped');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('a double tap, or both buttons, call once; slow phone: both wait', async () => {
  let answer: (v: unknown) => void = () => undefined;
  h.rpc.mockReturnValue(new Promise((r) => { answer = r; }));
  render(page(LINK));
  const [a, b] = [snooze()!, stop()];
  act(() => { b.click(); b.click(); a.click(); });
  expect([snooze()!.disabled, stop().disabled]).toEqual([true, true]);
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

it('a bad or old link: plain words after either tap', async () => {
  h.rpc.mockResolvedValue(no('link_not_valid'));
  for (const press of [stop, snooze]) {
    render(page(LINK));
    fireEvent.click(press()!);
    await says('This link does not work');
    cleanup();
  }
});

it.each([
  ['no signal', () => h.rpc.mockRejectedValueOnce(new Error('Failed to fetch'))],
  ['a server error', () => h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })],
  ['an answer we do not know', () => h.rpc.mockResolvedValueOnce({ data: null, error: null })],
])('%s: words, the buttons stay and work again', async (_n, breakIt) => {
  breakIt();
  render(page(LINK));
  fireEvent.click(snooze()!);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(FAILED));
  expect(snooze()!.disabled).toBe(false);
  fireEvent.click(stop());
  await says('Stopped');
  expect(screen.queryByRole('alert')).toBeNull();
});

describe('slow reply', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const pass = () => act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
  const hold = () => {
    const answer: Array<(v: unknown) => void> = [];
    h.rpc.mockImplementation(() => new Promise((r) => { answer.push(r); }));
    render(page(LINK));
    return async (i: number) => { await act(async () => { answer[i]({ data: { ok: true }, error: null }); }); };
  };

  it('stop: sent once more after a timeout; a success after the failure line still counts', async () => {
    const answer = hold();
    fireEvent.click(stop());
    await pass();
    expect(h.rpc).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    await pass();
    expect(screen.getByRole('alert').textContent).toBe(FAILED);
    await answer(0);
    expect(screen.getByRole('heading').textContent).toBe('Stopped');
  });

  it('snooze: not sent again, and a late success still counts', async () => {
    const answer = hold();
    fireEvent.click(snooze()!);
    await pass();
    expect(h.rpc).toHaveBeenCalledTimes(1);
    await answer(0);
    expect(screen.getByRole('heading').textContent).toBe('See you next month');
  });
});
