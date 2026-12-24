// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { useState } from 'react';
import { AttentionSearchInput } from '../AttentionSearchInput';

const PLAIN = 'Search events, venues, people...';

const Host = () => {
  const [q, setQ] = useState('');
  const [lightDone, setLightDone] = useState(false);
  return (
    <AttentionSearchInput
      value={q}
      onChange={(e) => setQ(e.target.value)}
      onClear={() => setQ('')}
      lightDone={lightDone}
      onLightDone={() => setLightDone(true)}
      aria-label="box"
    />
  );
};

const box = () => screen.getByLabelText('box') as HTMLInputElement;
const light = () => document.querySelector('.asb-light');
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const reducedMotion = (matches: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() });
};

beforeEach(() => { vi.useFakeTimers(); reducedMotion(false); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('AttentionSearchInput', () => {
  it('types an example while idle, with the light on', () => {
    render(<Host />);
    tick(75 * 5);
    expect(box().placeholder).toBe('Search');
    expect(light()).not.toBeNull();
  });

  it('tapping stops the typing and the light, and leaving does not replay the light', () => {
    render(<Host />);
    fireEvent.focus(box());
    tick(5000);
    expect(box().placeholder).toBe(PLAIN);
    expect(light()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    fireEvent.blur(box());
    tick(75 * 5);
    expect(box().placeholder).not.toBe(PLAIN);
    expect(light()).toBeNull();
  });

  it('never overwrites typed text', () => {
    render(<Host />);
    fireEvent.change(box(), { target: { value: 'salsa' } });
    tick(5000);
    expect(box().value).toBe('salsa');
    expect(box().placeholder).toBe(PLAIN);
  });

  it('leaves no timer after unmount', () => {
    const { unmount } = render(<Host />);
    tick(500);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reduce motion: nothing moves', () => {
    reducedMotion(true);
    render(<Host />);
    tick(5000);
    expect(box().placeholder).toBe(PLAIN);
    expect(light()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
