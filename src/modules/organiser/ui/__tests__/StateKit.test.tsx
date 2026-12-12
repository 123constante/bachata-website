// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoadingShapes, NoSignalBanner, SlowSignal, StateBlock, useSlowAfter } from '../StateKit';

afterEach(cleanup);
const count = (c: HTMLElement, cls: string) => c.querySelectorAll(`.org-sk.${cls}`).length;
const css = readFileSync(resolve(__dirname, '../stateKit.css'), 'utf8');

describe('LoadingShapes', () => {
  const cases: Array<['list' | 'event' | 'form' | 'hero' | 'tiles', Record<string, number>]> = [
    ['list', { t: 1, s: 1, r: 3 }],
    ['event', { t: 1, s: 1, b: 2, r: 1 }],
    ['form', { t: 1, s: 1, r: 2 }],
    ['hero', { t: 1, s: 1, h: 1 }],
    ['tiles', { t: 1, s: 1, k: 3, r: 2 }],
  ];
  it.each(cases)('%s renders exact shapes and a Loading status', (layout, want) => {
    const { container } = render(<LoadingShapes layout={layout} />);
    for (const k of ['t', 's', 'r', 'b', 'h', 'k']) expect(count(container, k)).toBe(want[k] ?? 0);
    expect(screen.getByRole('status').textContent).toBe('Loading');
    container.querySelectorAll('.org-sk').forEach((n) => expect(n.getAttribute('aria-hidden')).toBe('true'));
  });
  it('tiles grid is 3 columns with 8px gap', () => {
    const { container } = render(<LoadingShapes layout="tiles" />);
    const grid = container.querySelector('.org-sk.k')!.parentElement!;
    expect(grid.style.gap).toBe('8px');
    expect(grid.style.marginBottom).toBe('10px');
  });
});

describe('SlowSignal', () => {
  it('shows exact text and retries once', () => {
    const onRetry = vi.fn();
    render(<SlowSignal onRetry={onRetry} />);
    expect(screen.getByRole('status').textContent).toBe('Still loading. Your signal is slow.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('useSlowAfter', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('flips at 6000ms and resets when inactive', () => {
    const { result, rerender } = renderHook(({ a }) => useSlowAfter(a), { initialProps: { a: true } });
    act(() => { vi.advanceTimersByTime(5999); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(true);
    rerender({ a: false });
    expect(result.current).toBe(false);
  });
  it('leaves no timer after unmount', () => {
    const { unmount } = renderHook(() => useSlowAfter(true));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('NoSignalBanner', () => {
  it('exact text, role alert', () => {
    render(<NoSignalBanner />);
    expect(screen.getByRole('alert').textContent).toBe('No signal. Your text is kept.');
  });
});

describe('StateBlock', () => {
  it('error', () => {
    const onRetry = vi.fn();
    const { container } = render(<StateBlock kind="error" onRetry={onRetry} />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(container.querySelector('.org-state b')!.textContent).toBe('We could not load this');
    expect(container.querySelector('.org-state p')!.textContent).toBe('Nothing was lost.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('not-yours', () => {
    const go = vi.fn();
    const { container } = render(<StateBlock kind="not-yours" onGoToEvents={go} />);
    expect(container.querySelector('.org-state b')!.textContent).toBe('You cannot open this event');
    expect(container.querySelector('.org-state p')!.textContent).toBe('It is not on your organiser pages.');
    fireEvent.click(screen.getByRole('button', { name: 'My events' }));
    expect(go).toHaveBeenCalledTimes(1);
  });
});

describe('stateKit.css', () => {
  it('has the reduced-motion block', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
  });
  it('hides the shell around a kit screen and sets button weight and sub text size', () => {
    expect(css).toContain('.r4-look:has(.org-state-kit.org-screen) .r4-tabs');
    expect(css).toContain('[data-testid="r4-header"]');
    expect(css).toMatch(/\.org-main\{[^}]*font:inherit;font-weight:700/);
    expect(css).toMatch(/\.org-state p\{[^}]*font-size:15px/);
  });
  it('keeps mockup values', () => {
    expect(css).toContain('height:28px;width:55%;margin:6px auto 10px');
    expect(css).toContain('text-align:center;padding:90px 8px 0');
    expect(css).toContain('background:var(--amberbg);color:var(--amber);border-radius:12px;padding:10px 12px;font-weight:700;margin-bottom:12px');
    expect(css).toContain('--amber:#8a5a00;--amberbg:#fff3d6');
  });
});
