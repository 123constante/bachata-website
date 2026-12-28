// @vitest-environment jsdom
/** The waiting screen of the teacher and DJ area: pale loading, then "did not load" with Try again. Never a blank page. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_AREA_WAIT_MS, RoleAreaWait } from '../shared/RoleAreaWait';

const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const button = () => screen.queryByRole('button', { name: 'Try again' });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  act(() => onlineManager.setOnline(true));
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe.each([['teacher', 'Loading your teacher area'], ['dj', 'Loading your DJ area']] as const)('%s', (role, label) => {
  it('loading first, the card after the wait, and Try again waits afresh', () => {
    const retry = vi.fn();
    render(<RoleAreaWait role={role} onRetry={retry} />);
    const root = screen.getByTestId('role-area-wait');
    expect([root.className, root.dataset.look, root.dataset.role]).toEqual(['th', 'pale', role]);
    expect(screen.getByLabelText(label)).toBeTruthy();
    wait(ROLE_AREA_WAIT_MS - 1);
    expect(button()).toBeNull();
    wait(1);
    expect(root.textContent).toContain('did not load');
    expect(screen.queryByLabelText(label)).toBeNull();
    fireEvent.click(button()!);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(label)).toBeTruthy();
    wait(ROLE_AREA_WAIT_MS);
    expect(button()).toBeTruthy();
  });
});

it('no signal: the card at once; signal back: loading again', () => {
  onlineManager.setOnline(false);
  render(<RoleAreaWait role="teacher" onRetry={vi.fn()} />);
  expect(button()).toBeTruthy();
  act(() => onlineManager.setOnline(true));
  expect(button()).toBeNull();
  wait(ROLE_AREA_WAIT_MS);
  expect(button()).toBeTruthy();
});

it('a page opened with no signal at all (no "offline" event ever came): the card at once', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  render(<RoleAreaWait role="dj" onRetry={vi.fn()} />);
  expect(button()).toBeTruthy();
});

it('left before the wait is over: the timer is gone', () => {
  const { unmount } = render(<RoleAreaWait role="teacher" onRetry={vi.fn()} />);
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
