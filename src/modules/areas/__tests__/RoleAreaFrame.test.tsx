// @vitest-environment jsdom
/** The teacher and DJ area bar (RoleAreaFrame): calendar link, bell, Switch pill, and the "Discard changes?" sheet. */
import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  bell: true,
  bellBreaks: false,
  pillBreaks: false,
  user: null as null | { id: string; is_anonymous?: boolean },
  pill: vi.fn(),
}));
vi.mock('@/modules/dancer-app/shell/bellFlag', () => ({ get DANCER_BELL_ENABLED() { return h.bell; } }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({
  default: () => {
    if (h.bellBreaks) throw new Error('bell chunk failed');
    return <button type="button" data-testid="dancer-bell-button">Alerts</button>;
  },
}));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({
  default: (props: { where: { area: string }; pill?: boolean }) => {
    if (h.pillBreaks) throw new Error('pill chunk failed');
    h.pill(props);
    return <button type="button" data-testid="profile-switcher-button">Switch</button>;
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));

import { RoleAreaFrame } from '../shared/RoleAreaFrame';
import { useLeaveGuard } from '../shared/leaveGuard';

/** A form with one typed box: dirty as soon as something is typed. */
function Form() {
  const [v, setV] = useState('');
  useLeaveGuard(v !== '');
  return <input aria-label="City" value={v} onChange={(e) => setV(e.target.value)} />;
}
const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
type Role = 'teacher' | 'dj';

const frame = (role: Role) => <RoleAreaFrame role={role} testId="page"><Form /></RoleAreaFrame>;
const wrap = (ui: JSX.Element) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

/** The production kind of router: every way out goes through the blocker. */
function mountData(role: Role = 'teacher') {
  const router = createMemoryRouter([{ path: '/account/t/details', element: frame(role) }, { path: '*', element: <Where /> }], { initialEntries: ['/start', '/account/t/details'], initialIndex: 1 });
  render(wrap(<RouterProvider router={router} />));
  return router;
}
/** A plain router: the links ask themselves. */
const mountPlain = (role: Role = 'teacher') => render(wrap(<MemoryRouter initialEntries={['/account/t/details']}>{frame(role)}<Where /></MemoryRouter>));

beforeEach(() => {
  h.bell = true;
  h.bellBreaks = false;
  h.pillBreaks = false;
  h.user = { id: 'u1' };
  h.pill.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('area bar', () => {
  it.each<Role>(['teacher', 'dj'])('%s: calendar link to the site home, bell, Switch pill, in that order', async (role) => {
    mountPlain(role);
    const page = screen.getByTestId('page');
    expect([page.className, page.dataset.look, page.dataset.role]).toEqual(['th', 'pale', role]);
    const home = screen.getByRole('link', { name: 'Bachata Calendar' });
    expect(home.getAttribute('href')).toBe('/');
    const bell = await screen.findByTestId('dancer-bell-button');
    const pill = await screen.findByTestId('profile-switcher-button');
    expect(bell.parentElement?.className).toBe('dancer-app th-bell');
    expect(bell.parentElement?.dataset.profile).toBe('dancer');
    expect(h.pill).toHaveBeenCalledWith({ where: { area: role }, pill: true });
    expect(home.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bell.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('bell switch off: no bell, the pill stays', async () => {
    h.bell = false;
    mountPlain();
    expect(await screen.findByTestId('profile-switcher-button')).toBeTruthy();
    expect(screen.queryByTestId('dancer-bell-button')).toBeNull();
  });

  it.each([['signed out', null], ['a guest session', { id: 'g', is_anonymous: true }]])('%s: only the calendar link', async (_n, user) => {
    h.user = user;
    mountPlain();
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('site-home-link')).toBeTruthy();
    expect(screen.queryByTestId('dancer-bell-button')).toBeNull();
    expect(screen.queryByTestId('profile-switcher-button')).toBeNull();
  });

  it('the bell does not load: the calendar link, the pill and the screen still work', async () => {
    h.bellBreaks = true;
    mountPlain();
    expect(await screen.findByTestId('profile-switcher-button')).toBeTruthy();
    await waitFor(() => expect(document.querySelector('.th-bell')).toBeNull());
    expect(screen.getByLabelText('City')).toBeTruthy();
    fireEvent.click(screen.getByTestId('site-home-link'));
    expect(screen.getByTestId('where').textContent).toBe('/');
  });

  it('the Switch pill does not load: the bell and the calendar link stay', async () => {
    h.pillBreaks = true;
    mountPlain();
    expect(await screen.findByTestId('dancer-bell-button')).toBeTruthy();
    expect(screen.getByTestId('site-home-link')).toBeTruthy();
    expect(screen.getByLabelText('City')).toBeTruthy();
  });
});

describe('the look (teacherArea.css)', () => {
  const css = readFileSync('src/modules/areas/shared/look/teacherArea.css', 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body: body.trim() }));

  it('the red save-error box keeps its inner space: its padding rule beats ".th p"', () => {
    const padded = rules.filter((r) => r.sel.includes('.th-alert') && /padding:\s*12px 14px/.test(r.body));
    // Two classes outside :where() win over ".th p" (one class and one tag).
    expect(padded.some((r) => !r.sel.includes(':where(') && (r.sel.match(/\.th/g) ?? []).length >= 2)).toBe(true);
  });

  it('below the footer is the page colour, on the area pages only', () => {
    const below = rules.filter((r) => /(^|\s)body\b|\.gradient-bg/.test(r.sel));
    expect(below.length).toBeGreaterThan(0);
    const painted = below.map((r) => r.sel).join(', ');
    expect(painted).toMatch(/\sbody\b/);
    expect(painted).toContain('.gradient-bg');
    for (const r of below) {
      expect(r.body).toMatch(/background:\s*#e4e9e6/);
      // Every selector is scoped to a page on this look; a sheet or a toast on another page does not count.
      for (const one of r.sel.split(/,\s*(?=:root)/)) expect(one).toMatch(/^:root:has\(\.th\[data-look\]:not\(\.th-veil, \.th-toast\)\) (body|\.gradient-bg)$/);
    }
  });
});

describe('unsaved changes', () => {
  const type = () => fireEvent.change(screen.getByLabelText('City'), { target: { value: 'London' } });
  const typed = () => (screen.getByLabelText('City') as HTMLInputElement).value;

  it.each<[string, (r: ReturnType<typeof mountData>) => void, string]>([
    ['calendar link', () => { fireEvent.click(screen.getByTestId('site-home-link')); }, '/'],
    ['phone Back', (r) => { void r.navigate(-1); }, '/start'],
    ['any other link', (r) => { void r.navigate('/parties'); }, '/parties'],
  ])('%s: Keep editing keeps what was typed, Discard leaves', async (_n, leave, lands) => {
    const router = mountData('dj');
    type();
    await act(async () => { leave(router); });
    const sheet = await screen.findByTestId('discard-sheet');
    expect(sheet.textContent).toContain('What you changed is not saved yet. If you leave now, it is lost.');
    expect(sheet.closest('.th')?.getAttribute('data-role')).toBe('dj');
    fireEvent.click(screen.getByTestId('discard-keep'));
    await waitFor(() => expect(screen.queryByTestId('discard-sheet')).toBeNull());
    expect(typed()).toBe('London');
    await act(async () => { leave(router); });
    fireEvent.click(await screen.findByTestId('discard-leave'));
    await waitFor(() => expect(router.state.location.pathname).toBe(lands));
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); }],
    ['the X', () => { fireEvent.click(screen.getByTestId('sheet-close')); }],
  ])('%s is the same as Keep editing', async (_n, close) => {
    const router = mountData();
    type();
    await act(async () => { void router.navigate(-1); });
    await screen.findByTestId('discard-sheet');
    close();
    await waitFor(() => expect(screen.queryByTestId('discard-sheet')).toBeNull());
    expect(router.state.location.pathname).toBe('/account/t/details');
    expect(typed()).toBe('London');
  });

  it('without the production router the calendar link asks too', async () => {
    mountPlain();
    type();
    fireEvent.click(screen.getByTestId('site-home-link'));
    expect(screen.getByTestId('where').textContent).toBe('/account/t/details');
    fireEvent.click(await screen.findByTestId('discard-leave'));
    expect(screen.getByTestId('where').textContent).toBe('/');
  });

  it('nothing typed: it just goes', async () => {
    const router = mountData();
    await act(async () => { fireEvent.click(screen.getByTestId('site-home-link')); });
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByTestId('discard-sheet')).toBeNull();
  });
});
