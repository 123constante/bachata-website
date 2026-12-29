// @vitest-environment jsdom
// B74 (hunt_w3_b74_fixed): the gate never promises a link that lasts until cancelled.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GateScreen from '../screens/GateScreen';

const why = () => {
  render(<MemoryRouter><GateScreen token="t" /></MemoryRouter>);
  return screen.getByTestId('win-gate-why').textContent ?? '';
};
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('GateScreen expiry words', () => {
  it('expiry on: says the win runs out, with no number', () => {
    vi.stubEnv('VITE_ENABLE_RAFFLE_WIN_EXPIRY', 'true');
    const text = why();
    expect(text).toContain('This win runs out, so claim it soon');
    expect(text).not.toMatch(/\d+ days/);
    expect(text).not.toMatch(/until an organiser cancels/i);
  });
  it('expiry switch off: claims no lifetime at all', () => {
    vi.stubEnv('VITE_ENABLE_RAFFLE_WIN_EXPIRY', 'false');
    const text = why();
    expect(text).not.toMatch(/until an organiser cancels|60 days/i);
    expect(text).toContain('Keep this link private.');
  });
});
