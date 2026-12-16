// @vitest-environment jsdom
/**
 * signin-hint PR1: which header control shows, as a table of
 * host x hint x user x authStatus x flag. Flag off = today's header on every row.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type AuthStatus = 'resolving' | 'ready' | 'unavailable';
const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false, authStatus: 'ready' as AuthStatus } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const flags = vi.hoisted(() => ({ organiserSelfServe: true, searchV5: true, rafflesPage: false, signinHint: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));
vi.mock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => null }));
const env = vi.hoisted(() => {
  const st = { host: 'www.bachatacalendar.co.uk', hint: false };
  return {
    get host() { return st.host; },
    set host(v: string) { st.host = v; vi.stubGlobal('location', { hostname: v, protocol: 'https:' }); },
    get hint() { return st.hint; },
    set hint(v: boolean) { st.hint = v; document.cookie = `bc_hint=${v ? '1' : ''}; Path=/; Max-Age=${v ? 1000 : 0}`; },
  };
});

import { GlobalHeader } from '@/components/GlobalHeader';

afterEach(cleanup);

const SUB = 'salsa-night.bachatacalendar.co.uk';
const WWW = 'www.bachatacalendar.co.uk';
type Want = 'Account' | 'Account(www)' | 'Sign in' | 'none';

// [flag, host, hint, signedIn, authStatus, expected]
const ROWS: [boolean, string, boolean, boolean, AuthStatus, Want][] = [
  // Flag ON
  [true, SUB, true, false, 'ready', 'Account(www)'],
  [true, SUB, true, false, 'resolving', 'Account(www)'],
  [true, SUB, true, false, 'unavailable', 'Account(www)'],
  [true, SUB, false, false, 'ready', 'Sign in'],
  [true, SUB, false, false, 'resolving', 'none'],
  [true, SUB, true, true, 'ready', 'Account'],
  [true, WWW, true, false, 'ready', 'Sign in'],
  [true, WWW, false, false, 'ready', 'Sign in'],
  [true, WWW, true, true, 'ready', 'Account'],
  [true, WWW, true, false, 'resolving', 'none'],
  [true, 'localhost', true, false, 'ready', 'Sign in'],
  [true, 'x.bachatacalendar.co.uk.evil.com', true, false, 'ready', 'Sign in'],
  // Flag OFF: unchanged for every row
  [false, SUB, true, false, 'ready', 'Sign in'],
  [false, SUB, true, false, 'resolving', 'none'],
  [false, SUB, true, false, 'unavailable', 'none'],
  [false, SUB, false, false, 'ready', 'Sign in'],
  [false, SUB, true, true, 'ready', 'Account'],
  [false, WWW, true, false, 'ready', 'Sign in'],
  [false, WWW, true, true, 'ready', 'Account'],
];

const seen = (): Want => {
  const acc = screen.queryByTestId('header-account-link');
  const sign = screen.queryByTestId('header-sign-in-link');
  expect(acc && sign, 'both controls at once').toBeFalsy();
  if (acc) return acc.getAttribute('href') === 'https://www.bachatacalendar.co.uk/account/dancer' ? 'Account(www)' : 'Account';
  if (sign) return 'Sign in';
  return 'none';
};

describe('GlobalHeader signed-in hint', () => {
  it.each(ROWS)('flag=%s host=%s hint=%s signedIn=%s status=%s -> %s', (flag, host, hint, signedIn, status, want) => {
    flags.signinHint = flag;
    env.host = host;
    env.hint = hint;
    auth.value = { user: signedIn ? { id: 'me' } : null, isLoading: status === 'resolving', authStatus: status };
    render(<MemoryRouter initialEntries={['/event/abc']}><GlobalHeader /></MemoryRouter>);
    expect(seen()).toBe(want);
  });

  it('the hint Account icon matches the real one (size, label, icon)', () => {
    flags.signinHint = true; env.host = SUB; env.hint = true;
    auth.value = { user: null, isLoading: false, authStatus: 'ready' };
    render(<MemoryRouter initialEntries={['/event/abc']}><GlobalHeader /></MemoryRouter>);
    const el = screen.getByTestId('header-account-link');
    expect(el.getAttribute('aria-label')).toBe('Your account');
    expect(el.className).toContain('w-[44px] h-[44px]');
    expect(el.querySelector('svg')).not.toBeNull();
  });
});
