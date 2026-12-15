// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, proof: vi.fn() }));
vi.mock('@/lib/featureFlags', () => ({ flags: {} }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user, authStatus: 'ready' }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({
  EmailCodeProof: (p: { email: string; createUser?: boolean }) => { mocks.proof(p); return <div data-testid="proof" />; },
}));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ fetchOrganiserHome: async () => ({ organisers: [] }) }));
vi.mock('../claimLinkApi', () => ({ redeemClaimLink: async () => ({ kind: 'failed' }) }));

import ClaimLinkPage from '../ClaimLinkPage';

const TOKEN = 'a'.repeat(64);
const mount = () => render(<MemoryRouter initialEntries={[`/claim/${TOKEN}`]}><Routes><Route path="/claim/:token" element={<ClaimLinkPage />} /></Routes></MemoryRouter>);
afterEach(() => { cleanup(); mocks.proof.mockReset(); mocks.user = null; });

describe('claim link sign-up (P464)', () => {
  it('signed out: the code send may create the account, and Back keeps the typed email', () => {
    mount();
    fireEvent.change(screen.getByTestId('claim-email'), { target: { value: 'new@x.co' } });
    fireEvent.click(screen.getByTestId('claim-send'));
    expect(mocks.proof).toHaveBeenLastCalledWith(expect.objectContaining({ email: 'new@x.co', createUser: true }));
    fireEvent.click(screen.getByTestId('claim-back'));
    expect((screen.getByTestId('claim-email') as HTMLInputElement).value).toBe('new@x.co');
  });

  it('signed in: createUser is false', () => {
    mocks.user = { id: 'u1', email: 'a@b.co' };
    mount();
    expect(mocks.proof).toHaveBeenCalledWith(expect.objectContaining({ createUser: false }));
  });
});
