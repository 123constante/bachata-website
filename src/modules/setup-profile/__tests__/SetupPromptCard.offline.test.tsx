// @vitest-environment jsdom
/** "Set up my profile" card: offline the tap stays on the card with one line and Try again (P513). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const chunk = vi.hoisted(() => ({ fail: true }));
const nav = vi.hoisted(() => ({ go: vi.fn() }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => nav.go }));
vi.mock('@/pages/FinishProfile', () => {
  if (chunk.fail) throw new Error('Failed to fetch dynamically imported module');
  return { default: () => null };
});

import SetupPromptCard from '../SetupPromptCard';

describe('SetupPromptCard offline tap', () => {
  beforeEach(() => { Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true }); });
  afterEach(() => { cleanup(); nav.go.mockClear(); });

  it('stays on the card with the offline line and Try again, never navigates', async () => {
    render(<MemoryRouter><SetupPromptCard /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('setup-prompt-go'));
    await waitFor(() => expect(screen.getByTestId('setup-prompt-offline').textContent).toBe("You're offline. Connect and try again."));
    expect(screen.getByTestId('setup-prompt-go').textContent).toBe('Try again');
    expect(nav.go).not.toHaveBeenCalled();
  });
});
