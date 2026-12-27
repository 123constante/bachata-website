// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false } }));
const roles = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ myRolesQueryKey: () => ['my-roles'], fetchMyRoles: roles.fetch }));
import { JoinBox, joinKind } from '../restore/JoinBox';
import { Card, Heading, Row } from '../restore/Card';
import { Header, Tabs } from '../restore/Header';
import { LoadFailedBox, NotFoundBox } from '../restore/StateBoxes';

afterEach(() => { cleanup(); roles.fetch.mockReset(); });

const row = (role: string, active = true) => ({ role, active, complete: true });
const signedIn = { id: 'u', is_anonymous: false };

// Brief W2b table: signed-out, anonymous, loading, roles error, one role, both roles.
const CASES = [
  { name: 'signed out', user: null, authLoading: false, rows: undefined, failed: false, want: 'create' },
  { name: 'anonymous', user: { is_anonymous: true }, authLoading: false, rows: undefined, failed: false, want: 'create' },
  { name: 'sign-in still loading', user: null, authLoading: true, rows: undefined, failed: false, want: null },
  { name: 'roles loading', user: signedIn, authLoading: false, rows: undefined, failed: false, want: null },
  { name: 'roles error', user: signedIn, authLoading: false, rows: undefined, failed: true, want: null },
  { name: 'dancer only', user: signedIn, authLoading: false, rows: [row('dancer')], failed: false, want: 'add' },
  { name: 'teacher only', user: signedIn, authLoading: false, rows: [row('dancer'), row('teacher')], failed: false, want: 'add' },
  { name: 'dj only', user: signedIn, authLoading: false, rows: [row('dj')], failed: false, want: 'add' },
  { name: 'both, dj inactive', user: signedIn, authLoading: false, rows: [row('teacher'), row('dj', false)], failed: false, want: 'add' },
  { name: 'both roles', user: signedIn, authLoading: false, rows: [row('teacher'), row('dj')], failed: false, want: null },
] as const;

describe('joinKind', () => {
  it.each(CASES)('$name -> $want', (c) => {
    expect(joinKind({ user: c.user, authLoading: c.authLoading }, { rows: c.rows as never, failed: c.failed })).toBe(c.want);
  });
});

const mountJoin = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dancers/example-dancer']}><JoinBox /></MemoryRouter>
    </QueryClientProvider>,
  );

describe('JoinBox', () => {
  it('signed out: create box returning to this page, no roles read', async () => {
    auth.value = { user: null, isLoading: false };
    mountJoin();
    const link = await screen.findByRole('link', { name: 'Create your profile' });
    expect(link.getAttribute('href')).toBe('/auth?mode=signup&returnTo=%2Fdancers%2Fexample-dancer');
    expect(screen.getByText('Do you dance, teach or DJ?')).toBeTruthy();
    expect(roles.fetch).not.toHaveBeenCalled();
  });
  it('signed in with one role: add box to Your areas', async () => {
    auth.value = { user: signedIn, isLoading: false };
    roles.fetch.mockResolvedValue([row('dancer'), row('teacher')]);
    mountJoin();
    const link = await screen.findByRole('link', { name: 'Add your profile' });
    expect(link.getAttribute('href')).toBe('/account/areas');
    expect(screen.getByText('Do you teach or DJ?')).toBeTruthy();
  });
  it.each([['both roles', () => roles.fetch.mockResolvedValue([row('teacher'), row('dj')])], ['roles fail', () => roles.fetch.mockRejectedValue(new Error('boom'))]])('%s: no box', async (_n, arrange) => {
    auth.value = { user: signedIn, isLoading: false };
    arrange();
    mountJoin();
    await waitFor(() => expect(roles.fetch).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByTestId('join-box')).toBeNull();
  });
});

describe('Card', () => {
  it('empty rows are hidden; the first shown row has no rule', () => {
    render(
      <Card title="Dancer">
        <Row label="Years dancing" value={null} />
        <Row label="Dances as" value="Follower" />
        <Row label="Favourite songs" value="  " />
        <Row label="Instagram" value="@example.dancer" href="https://instagram.com/example.dancer" />
      </Card>,
    );
    expect(screen.getAllByTestId('row-label').map((n) => n.textContent)).toEqual(['Dances as', 'Instagram']);
    const [first, second] = screen.getAllByTestId('row');
    expect(first.style.borderTop).toMatch(/^(0|0px|)$/);
    expect(second.style.borderTop).toContain('1px solid');
    expect(second.getAttribute('target')).toBe('_blank');
  });
  it('a card with only empty rows is not rendered', () => {
    render(<Card title="Details"><Row label="Roots" value={null} /><Row label="Languages" value="" /></Card>);
    expect(screen.queryByTestId('restore-card')).toBeNull();
    expect(render(<Heading>Styles</Heading>).getByRole('heading', { level: 2, name: 'Styles' })).toBeTruthy();
  });
});

describe('Header and Tabs', () => {
  const mount = (ui: JSX.Element) => render(<MemoryRouter>{ui}</MemoryRouter>);
  it('no photo: initials, flag sticker from flagArt, city without postcode', () => {
    mount(<Header name="Example Dancer" photo={null} nationality="ES" city="London SE1 7PB" />);
    expect(screen.getByText('ED')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Spain/ })).toBeTruthy();
    expect(screen.getByText('London')).toBeTruthy();
  });
  it('nameless: "Dancer" and DA, no flag for no country', () => {
    mount(<Header name="  " photo={null} nationality={null} city={null} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dancer');
    expect(screen.getByText('DA')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });
  // Every nationality value on prod (2026-12-15 survey, 26 distinct) gets a sticker from flagArt.ts.
  it.each('AR|BG|BO|CO|CY|DE|EC|ES|FR|GB|GB-ENG|GE|GR|IN|IT|MX|NZ|PK|PL|PT|RO|SK|TW|UA|VE|ZA'.split('|'))('prod code %s draws a sticker', (code) => {
    const { container } = mount(<Header name="A B" photo={null} nationality={code} city={null} />);
    const svg = container.querySelector('svg[data-nationality-flag]');
    expect(svg?.innerHTML.length).toBeGreaterThan(0);
  });
  // A cut-out photo has a see-through background: nothing may be painted behind it. Initials keep the fill.
  it('circle is see-through behind a photo and filled behind initials', () => {
    const { container } = mount(<Header name="A B" photo="https://example.test/a.png" nationality={null} city={null} />);
    const circle = () => container.querySelector<HTMLElement>('[data-photo]')!;
    expect(circle().style.background).toBe('transparent');
    fireEvent.error(container.querySelector('img')!);
    expect(circle().getAttribute('data-photo')).toBe('initials');
    expect(circle().style.background).not.toBe('transparent');
  });
  it('tabs come from the live model; one role shows none', () => {
    mount(<Tabs roles={['dancer', 'teacher']} current="dancer" slug="example" />);
    const links = screen.getAllByRole('link');
    expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([['Dancer', '/dancers/example'], ['Teacher', '/teachers/example']]);
    expect(links[0].getAttribute('aria-current')).toBe('page');
    cleanup();
    mount(<Tabs roles={['dancer']} current="dancer" slug="example" />);
    expect(screen.queryByTestId('restore-tabs')).toBeNull();
  });
});

describe('Row grid', () => {
  it('a labelled plain row and a link row share 92px 1fr 30px; icon rows keep 24px 1fr', () => {
    render(<Card title="T"><Row label="A" value="x" /><Row label="B" value="y" href="https://e.com" /><Row icon={<i />} value="z" /></Card>);
    const rows = screen.getAllByTestId('row');
    expect(rows[0].style.gridTemplateColumns).toBe('92px 1fr 30px');
    expect(rows[1].style.gridTemplateColumns).toBe('92px 1fr 30px');
    expect(rows[2].style.gridTemplateColumns).toBe('24px 1fr');
  });
});

describe('Tab order', () => {
  it('draws Dancer, Teacher, DJ whatever the live order', () => {
    render(<MemoryRouter><Tabs roles={['dancer', 'teacher', 'dj']} current="dj" slug="x" /></MemoryRouter>);
    expect(screen.getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([['Dancer', '/dancers/x'], ['Teacher', '/teachers/x'], ['DJ', '/djs/x']]);
  });
});

describe('Not found by role', () => {
  it.each([['teacher', 'We could not find this teacher', 'See all teachers', '/teachers'], ['dj', 'We could not find this DJ', 'See all DJs', '/djs']] as const)('%s', (role, title, cta, to) => {
    render(<MemoryRouter><NotFoundBox role={role} /></MemoryRouter>);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText('The page may have moved or been removed.')).toBeTruthy();
    expect(screen.getByRole('link', { name: cta }).getAttribute('href')).toBe(to);
  });
});

describe('State boxes', () => {
  it('not found links to the list; load failed retries', () => {
    const onRetry = vi.fn();
    render(<MemoryRouter><NotFoundBox /><LoadFailedBox onRetry={onRetry} /></MemoryRouter>);
    expect(screen.getByText('We could not find this dancer')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See all dancers' }).getAttribute('href')).toBe('/dancers');
    expect(screen.getByText('This page did not load')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
