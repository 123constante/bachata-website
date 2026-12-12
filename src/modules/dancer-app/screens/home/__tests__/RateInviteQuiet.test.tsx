// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RateInvite from '../RateInvite';
import { DANCER_TABS } from '../../../shell/routes';

const mount = () => render(<MemoryRouter><RateInvite /></MemoryRouter>);
const nightsPath = DANCER_TABS.find((t) => t.id === 'nights')?.path ?? '/app';

describe('RateInvite quiet flag', () => {
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

  it('flag off keeps the old markup', () => {
    vi.stubEnv('VITE_ENABLE_HOME_QUIET', '');
    const { container } = mount();
    expect(container.querySelector('.rl-intro')).not.toBeNull();
    expect(container.querySelector('.rq')).toBeNull();
  });

  it('flag value other than true stays off', () => {
    vi.stubEnv('VITE_ENABLE_HOME_QUIET', '1');
    const { container } = mount();
    expect(container.querySelector('.rl-intro')).not.toBeNull();
  });

  it('flag on shows one row, same words, same link', () => {
    vi.stubEnv('VITE_ENABLE_HOME_QUIET', 'true');
    const { container } = mount();
    expect(container.querySelector('.rl-intro')).toBeNull();
    expect(container.querySelector('.rq')).not.toBeNull();
    expect(screen.getByText('Went out lately?')).toBeTruthy();
    expect(screen.getByText('Rate the dancing at the events you went to.')).toBeTruthy();
    expect(screen.getByTestId('rate-invite')).toBeTruthy();
    const go = screen.getByTestId('rate-invite-go');
    expect(go.textContent).toBe('Rate an event');
    expect(go.getAttribute('href')).toBe(nightsPath);
  });
});
