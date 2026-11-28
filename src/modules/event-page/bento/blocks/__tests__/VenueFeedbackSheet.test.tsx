// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({ user: null as unknown, rpc: vi.fn(), navigate: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc } }));
vi.mock('react-router-dom', async (orig) => ({
  ...(await orig<typeof import('react-router-dom')>()),
  useNavigate: () => h.navigate,
}));

import { VenueFeedbackSheet } from '../VenueFeedbackSheet';

const KEY = 'venue-feedback:v1';
const mount = () =>
  render(
    <MemoryRouter>
      <VenueFeedbackSheet venueId="v1" />
    </MemoryRouter>,
  );

beforeEach(() => {
  installJsdomPolyfills();
  sessionStorage.clear();
  h.rpc.mockReset();
  h.navigate.mockReset();
});
afterEach(cleanup);

describe('VenueFeedbackSheet', () => {
  it('signed out: prompt shows and the Sign in button gets focus', () => {
    h.user = null;
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    expect(screen.getByText('Sign in to tell us what is wrong')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sign in' }));
  });

  it('signed out: Sign in saves nothing extra and navigates with returnTo', () => {
    h.user = null;
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(h.navigate).toHaveBeenCalledTimes(1);
    expect(String(h.navigate.mock.calls[0][0])).toContain('/auth?mode=signin&returnTo=');
  });

  it('signed in: typed text survives close and reopen', async () => {
    h.user = { id: 'u1' };
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    fireEvent.change(screen.getByLabelText('What is wrong?'), { target: { value: 'Wrong floor' } });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByLabelText('What is wrong?')).toBeNull());
    fireEvent.click(screen.getByText('Something wrong?'));
    expect((screen.getByLabelText('What is wrong?') as HTMLTextAreaElement).value).toBe('Wrong floor');
  });

  it('a stored draft is restored on mount (sessionStorage key venue-feedback:<id>)', () => {
    h.user = { id: 'u1' };
    sessionStorage.setItem(KEY, 'Saved before sign in');
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    expect((screen.getByLabelText('What is wrong?') as HTMLTextAreaElement).value).toBe('Saved before sign in');
  });

  it('successful send clears the stored draft', async () => {
    h.user = { id: 'u1' };
    sessionStorage.setItem(KEY, 'Wrong floor');
    h.rpc.mockResolvedValue({ error: null });
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(screen.getByText(/we will take a look/)).toBeTruthy());
    expect(h.rpc).toHaveBeenCalledWith('submit_feedback_v1', { p_body: 'Wrong floor', p_kind: 'venue', p_page: 'venue:v1' });
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('failed send keeps the typed text and the stored draft', async () => {
    h.user = { id: 'u1' };
    sessionStorage.setItem(KEY, 'Wrong floor');
    h.rpc.mockResolvedValue({ error: new Error('boom') });
    mount();
    fireEvent.click(screen.getByText('Something wrong?'));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect((screen.getByLabelText('What is wrong?') as HTMLTextAreaElement).value).toBe('Wrong floor');
    expect(sessionStorage.getItem(KEY)).toBe('Wrong floor');
  });
});
