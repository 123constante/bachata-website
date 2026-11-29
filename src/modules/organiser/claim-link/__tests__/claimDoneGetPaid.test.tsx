// @vitest-environment jsdom
/** Claim done step: flag x organiserTicketing x organiserId. Off or missing id = today's screen. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  flags: { claimDoneGetPaid: true, organiserTicketing: true },
  redeem: vi.fn(),
}));
vi.mock('@/lib/featureFlags', () => ({ flags: mocks.flags }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.co' }, authStatus: 'ready' }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/organiser/shared/components/EmailCodeProof', () => ({ EmailCodeProof: () => null }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ fetchOrganiserHome: async () => ({ organisers: [{ id: 'org-1', name: 'Salsa Club' }] }) }));
vi.mock('../claimLinkApi', () => ({ redeemClaimLink: (...a: unknown[]) => mocks.redeem(...a) }));

import ClaimLinkPage from '../ClaimLinkPage';

const TOKEN = 'a'.repeat(64);

async function toDone(organiserId: string | null) {
  mocks.redeem.mockResolvedValue({ kind: 'success', organiserId, aboutYouNeeded: false });
  render(
    <MemoryRouter initialEntries={[`/claim/${TOKEN}`]}>
      <Routes><Route path="/claim/:token" element={<ClaimLinkPage />} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByTestId('claim-continue'));
  return screen.findByTestId('claim-done-line');
}

afterEach(() => { cleanup(); mocks.redeem.mockReset(); mocks.flags.claimDoneGetPaid = true; mocks.flags.organiserTicketing = true; });

describe('claim done step', () => {
  it('flag off: only Open my page', async () => {
    mocks.flags.claimDoneGetPaid = false;
    await toDone('org-1');
    expect(screen.queryByTestId('claim-set-up-payouts')).toBeNull();
    expect(screen.getByTestId('claim-open-page')).toBeTruthy();
    expect(screen.getByText('Your page is live. Welcome aboard.')).toBeTruthy();
  });
  it('organiserTicketing off: today\'s screen', async () => {
    mocks.flags.organiserTicketing = false;
    await toDone('org-1');
    expect(screen.queryByTestId('claim-set-up-payouts')).toBeNull();
  });
  it('flag on: Set up payouts links to get-paid, Open my page stays', async () => {
    await toDone('org-1');
    expect(screen.getByTestId('claim-set-up-payouts').getAttribute('href')).toBe('/account/p3/get-paid?o=org-1');
    expect(screen.getByTestId('claim-open-page')).toBeTruthy();
    expect(screen.getByText('Sell your tickets here')).toBeTruthy();
    expect(screen.getByTestId('claim-done-page-name').textContent).toBe('Salsa Club');
  });
  it('missing organiserId: old screen', async () => {
    await toDone(null);
    expect(screen.queryByTestId('claim-set-up-payouts')).toBeNull();
    expect(screen.getByTestId('claim-open-page')).toBeTruthy();
  });
});
