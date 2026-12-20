// @vitest-environment jsdom
/** Gate sheet "Set up my profile": offline the tap keeps the sheet, shows one line and Try again. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const chunk = vi.hoisted(() => ({ fail: true }));
const nav = vi.hoisted(() => ({ go: vi.fn() }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => nav.go }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), auth: {} } }));
vi.mock('@/pages/FinishProfile', () => {
  if (chunk.fail) throw new Error('Failed to fetch dynamically imported module');
  return { default: () => null };
});

import { OrganiserSheet } from '../OrganiserSheet';

const task = { kind: 'gate', gate: 'finish', missing: ['city'], finishLabel: 'Set up my profile', then: { kind: 'create', name: 'Ritmo' } } as never;

function mount() {
  return render(
    <MemoryRouter>
      <OrganiserSheet task={task} onTaskChange={vi.fn()} email="me@x.example" mailboxProven onClaimed={vi.fn()} onRequested={vi.fn()} onCreated={vi.fn()} onFindPage={vi.fn()} onHome={vi.fn()} />
    </MemoryRouter>,
  );
}

describe('gate sheet offline tap', () => {
  beforeEach(() => { Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true }); });
  afterEach(() => { cleanup(); vi.resetModules(); nav.go.mockClear(); });

  it('shows the offline line and Try again, never leaves the sheet', async () => {
    mount();
    fireEvent.click(screen.getByTestId('onboarding-gate-finish'));
    await waitFor(() => expect(screen.getByTestId('onboarding-gate-offline').textContent).toBe("You're offline. Connect and try again."));
    expect(screen.getByTestId('onboarding-gate-finish').textContent).toBe('Try again');
    expect(screen.getByTestId('onboarding-gate')).toBeTruthy();
  });

  it('offline tap never navigates', async () => {
    mount();
    fireEvent.click(screen.getByTestId('onboarding-gate-finish'));
    await waitFor(() => screen.getByTestId('onboarding-gate-offline'));
    expect(nav.go).not.toHaveBeenCalled();
  });
});
