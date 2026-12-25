// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../statusQuery', () => ({ fetchOnboardingStatus: vi.fn(), onboardingStatusKey: (id?: string) => ['status', id] }));

import { useGateAnswer } from '../gateRule';

afterEach(() => { onlineManager.setOnline(true); cleanup(); });

describe('gate read while offline', () => {
  it('is no answer, never "checking" for ever', () => {
    onlineManager.setOnline(false);
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useGateAnswer([]), { wrapper });
    expect(result.current.answer).toEqual({ s: 'unknown' });
  });
});
