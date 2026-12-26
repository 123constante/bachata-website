// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ auth: { user: null as null | { id: string }, authStatus: 'ready' }, track: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: h.track }));

import JoinAsk from '@/components/JoinAsk';
import { JOIN_ASK_HIDE_MS, JOIN_ASK_STORAGE_KEY } from '@/lib/joinAsk';

const tree = (path = '/classes') => (
  <MemoryRouter initialEntries={[path]}>
    <JoinAsk />
  </MemoryRouter>
);
const card = () => screen.queryByTestId('join-ask');
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 10)));

beforeEach(() => {
  h.auth = { user: null, authStatus: 'ready' };
  h.track.mockReset();
  localStorage.clear();
});
afterEach(cleanup);

describe('join card', () => {
  it('links a signed-out visitor to dancer sign-up and back to this page', () => {
    render(tree());
    const href = screen.getByRole('link', { name: 'Join free' }).getAttribute('href')!;
    expect(href).toMatch(/^\/auth\?mode=signup&userType=dancer&returnTo=%2Fclasses&from=/);
  });

  it.each([
    ['auth is not known yet', { user: null, authStatus: 'resolving' }],
    ['auth could not be told', { user: null, authStatus: 'unavailable' }],
    ['someone is signed in', { user: { id: 'a' }, authStatus: 'ready' }],
  ])('is absent when %s', (_, auth) => {
    h.auth = auth;
    render(tree());
    expect(card()).toBeNull();
  });

  it('is not in the server HTML', () => {
    h.auth = { user: null, authStatus: 'resolving' };
    expect(renderToString(tree())).not.toContain('join-ask');
  });

  it('Close hides it for 30 days, then it comes back', () => {
    render(tree());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(card()).toBeNull();
    cleanup();
    render(tree());
    expect(card()).toBeNull();
    cleanup();
    localStorage.setItem(JOIN_ASK_STORAGE_KEY, String(Date.now() - JOIN_ASK_HIDE_MS - 1));
    render(tree());
    expect(card()).not.toBeNull();
  });

  it.each([
    ['/', 'join_home'],
    ['/classes', 'join_classes'],
    ['/parties', 'join_parties'],
    ['/bachata-london-friday', 'join_weekday'],
  ])('counts %s once as shown and on tap as ok', async (path, step) => {
    const view = render(tree(path));
    view.rerender(tree(path));
    await settle();
    fireEvent.click(screen.getByRole('link', { name: 'Join free' }));
    await settle();
    expect(h.track.mock.calls.map((c) => c[0])).toEqual([
      { step, outcome: 'shown' },
      { step, outcome: 'ok' },
    ]);
  });
});
