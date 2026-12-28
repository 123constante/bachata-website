// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { withRefCode, nightLinkOf, pageLinkOf } from '../shareLinks';

const fetchShareCode = vi.fn();
const flagState = { refLinks: false };
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/featureFlags', () => ({ flags: new Proxy({}, { get: (_t, k) => (k === 'refLinks' ? flagState.refLinks : false) }) }));
vi.mock('../../data/analyticsV2', async (orig) => ({ ...(await orig<object>()), fetchShareCode: (...a: unknown[]) => fetchShareCode(...a) }));

import { parseShareCode } from '../../data/analyticsV2';
import { useP3RefLink } from '../../data/useP3RefLink';

const wrap = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);
const NIGHT = nightLinkOf('https://x.test', 'abc') as string;

describe('withRefCode', () => {
  it('keeps a valid code', () => expect(withRefCode(NIGHT, 'abc123', false)).toBe(`${NIGHT}?ref=abc123`));
  it('lower-cases', () => expect(withRefCode(NIGHT, 'ABC123', false)).toBe(`${NIGHT}?ref=abc123`));
  it.each(['abc12', 'abcdefghijklm', 'abc-12!', '', null, undefined])('drops %s', (c) => expect(withRefCode(NIGHT, c as string, false)).toBe(NIGHT));
  it('drops a disabled code', () => expect(withRefCode(NIGHT, 'abc123', true)).toBe(NIGHT));
  it('keeps existing query with &', () => expect(withRefCode(`${NIGHT}?occurrenceId=9`, 'abc123', false)).toBe(`${NIGHT}?occurrenceId=9&ref=abc123`));
  it('replaces an existing ref', () => expect(withRefCode(`${NIGHT}?ref=old000&a=1`, 'abc123', false)).toBe(`${NIGHT}?ref=abc123&a=1`));
  it('works on page links', () => expect(withRefCode(pageLinkOf('https://x.test', 'p1'), 'abc123', false)).toBe('https://x.test/organisers/p1?ref=abc123'));
});

describe('useP3RefLink', () => {
  beforeEach(() => { fetchShareCode.mockReset(); });
  it('flag off: plain link, RPC never called', async () => {
    flagState.refLinks = false;
    fetchShareCode.mockResolvedValue({ code: 'abc123', disabled: false });
    const { result } = renderHook(() => useP3RefLink('p1'), { wrapper: wrap });
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current(NIGHT)).toBe(NIGHT);
    expect(fetchShareCode).not.toHaveBeenCalled();
  });
  it('flag on + code: tagged; loading first is plain', async () => {
    flagState.refLinks = true;
    fetchShareCode.mockResolvedValue({ code: 'abc123', disabled: false });
    const { result } = renderHook(() => useP3RefLink('p1'), { wrapper: wrap });
    expect(result.current(NIGHT)).toBe(NIGHT);
    await waitFor(() => expect(result.current(NIGHT)).toBe(`${NIGHT}?ref=abc123`));
  });
  it('flag on + raw RPC shape through parseShareCode: tagged', async () => {
    flagState.refLinks = true;
    fetchShareCode.mockResolvedValue(parseShareCode({ share_code: 'abc123', disabled: false }));
    const { result } = renderHook(() => useP3RefLink('p1'), { wrapper: wrap });
    await waitFor(() => expect(result.current(NIGHT)).toBe(`${NIGHT}?ref=abc123`));
  });
  it('flag on + 42501 error: plain link', async () => {
    flagState.refLinks = true;
    fetchShareCode.mockRejectedValue({ code: '42501' });
    const { result } = renderHook(() => useP3RefLink('p1'), { wrapper: wrap });
    await waitFor(() => expect(fetchShareCode).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current(NIGHT)).toBe(NIGHT);
  });
});

describe('flag source', () => {
  it('refLinks is defined from VITE_ENABLE_REF_LINKS', () => {
    expect(readFileSync('src/lib/featureFlags.ts', 'utf8')).toMatch(/refLinks:\s+import\.meta\.env\.VITE_ENABLE_REF_LINKS === 'true'/);
  });
});
