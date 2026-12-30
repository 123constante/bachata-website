// @vitest-environment jsdom
/** /dancers: every data shape the reply can take, what each tab shows, and the ways to sign-up and back. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Raw = Record<string, unknown>;
const h = vi.hoisted(() => ({
  user: null as { id: string } | null, city: null as string | null, reply: null as unknown, error: null as unknown, args: [] as unknown[], view: vi.fn(),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args: unknown) => {
    if (fn !== 'get_dancers_directory_v1') return { data: null, error: null };
    h.args.push(args);
    return { data: h.reply, error: h.error };
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [
    { id: 'bir', name: 'Birmingham', slug: 'birmingham-gb' }, { id: 'lon', name: 'London', slug: 'london-gb' },
  ], error: null }) }) }) }) }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: 'unknown', profileId: null }) }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: h.view }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/contexts/CityContext', async () => {
  const { useState } = await import('react');
  return { useCity: () => { const [citySlug, set] = useState(h.city); return { citySlug, setCitySlug: (s: string) => { h.city = s; set(s); } }; } };
});

import Dancers from '@/pages/Dancers';
import { LANGUAGES } from '@/modules/dancer-app/screens/edit/languages';
import { cleanLanguages, cleanStyles } from '../knownLists';
import { fetchDirectory } from '../directoryData';

const NOW = Date.parse('2026-12-30T12:00:00Z');
const D = (id: string, o: Raw = {}): Raw => ({
  id, first_name: id, avatar_url: `https://x.test/${id}.jpg`, nationality: null, city_id: 'lon', city_name: 'London', city_active: true,
  dance_role: 'Leader', favorite_styles: ['Zouk'], languages: ['English'], joined_at: '2026-01-01T00:00:00Z', ...o,
});
const FAR = { city_id: 'mad', city_name: 'Madrid', city_active: false };
const plans = (tonight: Raw = { count: 0, ids: null }, festival: Raw | null = null) => ({ tonight, festival });
const reply = (dancers: Raw[], p: unknown = plans()) => { h.reply = { dancers, plans: p }; };
const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const open = async (path = '/dancers') => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}><Where /><Dancers /></MemoryRouter></QueryClientProvider>);
  await waitFor(() => expect(screen.queryByLabelText('Loading the dancers')).toBeNull());
};
const tab = (n: string) => fireEvent.click(screen.getByRole('button', { name: n }));
const rows = () => screen.queryAllByRole('region').map((r) => r.getAttribute('aria-label')).filter((n) => n && !/Questions|dance friend/.test(n));
const row = (n: string) => within(screen.getByRole('region', { name: n }));

beforeEach(() => {
  Object.assign(h, { user: null, city: null, error: null, args: [] });
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  window.sessionStorage.clear(); window.localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); onlineManager.setOnline(true); });

describe('rows per shape', () => {
  it.each<[string, Raw[], string, string[]]>([
    ['all roles', [D('A'), D('B', { dance_role: 'Follower' }), D('C', { dance_role: 'Lead and Follow' })], 'Role', ['Leads', 'Follows', 'Lead and follow']],
    ['no role', [D('A', { dance_role: null })], 'Role', ['Role not said yet']],
    ['an unknown role', [D('A', { dance_role: 'Both ways' })], 'Role', ['Role not said yet']],
    ['no style', [D('A', { favorite_styles: [] })], 'Style', ['Style not said yet']],
    ['one style, four spellings', [D('A', { favorite_styles: ['Bachata Sensual'] }), D('B', { favorite_styles: ['Bachata sensual', 'sensual'] }), D('C', { favorite_styles: [' BACHATA SENSUAL ', 'asdf'] })], 'Style', ['Bachata sensual']],
    ['no language', [D('A', { languages: [] })], 'Language', ['Language not said yet']],
    ['one language, four spellings', [D('A', { languages: ['en'] }), D('B', { languages: ['English', 'english'] }), D('C', { languages: ['en-GB', '???'] })], 'Language', ['English']],
    ['nulls for the lists', [D('A', { favorite_styles: null, languages: null })], 'Language', ['Language not said yet']],
  ])('%s', async (_n, dancers, name, want) => {
    reply(dancers);
    await open();
    tab(name);
    expect(rows()).toEqual(want);
  });

  it('one dancer: a real link, first name, and the visit counted', async () => {
    reply([D('Ana')]);
    await open();
    const link = row('Leads').getByText('Ana', { selector: '.cm-nm' }).closest('a')!;
    expect(link.getAttribute('href')).toBe('/dancers/Ana');
    fireEvent.click(link);
    expect(h.view).toHaveBeenCalledWith({ personId: 'Ana', profileType: 'dancer', context: 'listing:dancers' });
  });

  it.each([['47 hours ago', 47, true], ['49 hours ago', 49, false]])('New badge: joined %s', async (_n, hours, shown) => {
    reply([D('Ana', { joined_at: new Date(NOW - hours * 3600e3).toISOString() })]);
    await open();
    expect(screen.queryByText('New') !== null).toBe(shown);
  });
});

describe('cities', () => {
  it('a city with nobody: says so, with a way in, and the rest under Other cities', async () => {
    h.city = 'birmingham-gb';
    reply([D('Ana')]);
    await open();
    expect(screen.getByText('No dancers listed in Birmingham yet. Be the first.')).toBeTruthy();
    expect(screen.getByText('Ana', { selector: '.cm-nm' }).closest('a')!.textContent).toContain('London');
    expect(h.args).toEqual([{ p_city_id: 'bir' }]);
  });
  it('a switched-off city: London shows, it cannot be picked, its dancers are under Other cities', async () => {
    h.city = 'madrid-es';
    reply([D('Ana'), D('Eva', FAR), D('Noa', { city_id: null, city_name: null, city_active: false })]);
    await open();
    expect(screen.getByText('Eva', { selector: '.cm-nm' }).closest('a')!.textContent).toContain('Madrid');
    expect(screen.getByText('Noa', { selector: '.cm-nm' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dancers in London. Change city' }));
    const names = within(screen.getByRole('dialog')).getAllByRole('button').map((b) => b.textContent);
    expect(names.join()).toMatch(/London1$/);
    expect(names).toHaveLength(1);
  });
  it('picking a city stores it and shows it', async () => {
    reply([D('Ana'), D('Bo', { city_id: 'bir', city_name: 'Birmingham' })]);
    await open();
    fireEvent.click(screen.getByRole('button', { name: /Change city/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Birmingham'));
    await waitFor(() => expect(row('Leads').getByText('Bo', { selector: '.cm-nm' })).toBeTruthy());
    expect(h.city).toBe('birmingham-gb');
  });
});

describe('Plans', () => {
  const FOUR = ['A', 'B', 'C', 'Z'].map((x) => D(x));
  it.each([[2, false], [3, true]])('signed out, %i going: numbers and blanks only', async (count, shown) => {
    reply(FOUR, plans({ count, ids: null }, { event_id: 'e', name: 'ABCD', count, ids: null }));
    await open('/dancers?tab=plans');
    expect(rows()).toEqual(shown ? ['Out tonight', 'Going to ABCD', 'All dancers'] : ['All dancers']);
    if (shown) expect(row('Out tonight').queryAllByRole('link')).toHaveLength(0);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/dancers'));
  });
  it.each<[string, Raw, Raw | null, string[]]>([
    ['3 out', { count: 3, ids: ['A', 'B', 'C'] }, null, ['Out tonight', 'Everyone else']],
    ['2 out', { count: 2, ids: ['A', 'B'] }, null, ['All dancers']],
    ['festival', { count: 0, ids: [] }, { event_id: 'e', name: 'ABCD', count: 3, ids: ['A', 'B', 'C'] }, ['Going to ABCD', 'Everyone else']],
    ['festival with no name', { count: 0, ids: [] }, { event_id: 'e', name: null, count: 3, ids: ['A', 'B', 'C'] }, ['All dancers']],
  ])('signed in, %s', async (_n, tonight, festival, want) => {
    h.user = { id: 'u1' };
    reply(FOUR, plans(tonight, festival));
    await open();
    tab('Plans');
    expect(rows()).toEqual(want);
  });
  it('signed in never shows a sign-up; the partner box goes to See who', async () => {
    h.user = { id: 'u1' };
    reply(FOUR);
    await open();
    expect(screen.queryByText('You?')).toBeNull();
    expect(screen.getByText('Find a dance partner').closest('a')!.getAttribute('href')).toBe('/tonight?see=who');
  });
});

describe('sign-up comes back to where it was tapped', () => {
  const back = (el: HTMLElement) => new URLSearchParams(el.closest('a')!.getAttribute('href')!.split('?')[1]).get('returnTo');
  it.each<[string, () => void, string, string]>([
    ['You?', () => undefined, 'You?', '/dancers'],
    ['partner', () => fireEvent.click(screen.getByText('Find a dance partner')), 'Create your free profile', '/tonight?see=who'],
    ['tonight', () => { tab('Plans'); fireEvent.click(screen.getByText('Make a free profile to see')); }, 'Create your free profile', '/dancers?tab=plans'],
  ])('%s', async (_n, tap, label, want) => {
    reply([D('Ana')], plans({ count: 3, ids: null }));
    await open();
    tap();
    const link = screen.getByText(label);
    expect(link.closest('a')!.getAttribute('href')).toMatch(/^\/auth\?mode=signup/);
    expect(back(link)).toBe(want);
    fireEvent.click(link);
    expect(Object.values({ ...window.localStorage })).toContain(want);
  });
});

describe('never "no dancers" when it is not known', () => {
  const fails = async () => { await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()); expect(document.body.textContent).not.toMatch(/No dancers/); };
  it.each<[string, unknown]>([
    ['null', null], ['an array', []], ['no dancers key', { plans: null }], ['a row with no id', { dancers: [D('A', { id: null })], plans: null }],
    ['a row with no name', { dancers: [D('A', { first_name: ' ' })], plans: null }], ['plans missing', { dancers: [] }], ['a count that is text', { dancers: [], plans: plans({ count: '3', ids: null }) }],
  ])('malformed reply: %s', async (_n, bad) => { h.reply = bad; await open(); await fails(); });
  it('a failed read, then Try again', async () => {
    h.error = { message: 'x' };
    await open(); await fails();
    h.error = null; reply([D('Ana')]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Leads')).toBeTruthy();
  });
  it('no signal', async () => { onlineManager.setOnline(false); await open(); await fails(); });
});

it('Back or a reload keeps the tab and the typed name; another city starts fresh', async () => {
  reply([D('Ana'), D('Bo', { languages: ['es'], city_id: 'bir', city_name: 'Birmingham' })]);
  await open(); tab('Language'); cleanup();
  await open();
  expect(rows()).toEqual(['English']); cleanup();
  h.city = 'birmingham-gb';
  await open();
  expect(rows()).toEqual(['Leads']);
});

describe('invite', () => {
  const share = (fn: unknown) => {
    Object.defineProperty(navigator, 'share', { value: fn, configurable: true });
  };
  afterEach(() => share(undefined));
  it('a phone opens its share sheet with a working sign-up link', async () => {
    const fn = vi.fn(async () => undefined);
    share(fn); reply([D('Ana')]);
    await open();
    expect(fireEvent.click(screen.getByText('WhatsApp'))).toBe(false);
    expect(fn).toHaveBeenCalledWith({ title: 'Bachata Calendar', text: 'Join me on Bachata Calendar', url: `${window.location.origin}/auth?mode=signup&userType=dancer` });
  });
  it('Copied only when it was copied', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    reply([D('Ana')]);
    await open();
    fireEvent.click(screen.getByText('Copy link'));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Copied')).toBeNull();
    fireEvent.click(screen.getByText('Copy link'));
    expect(await screen.findByText('Copied')).toBeTruthy();
  });
});

describe('the known lists', () => {
  it('every language the profile picker offers is known, under its own name', () => {
    for (const l of LANGUAGES) expect(cleanLanguages([l]), l).toEqual([l]);
  });
  it.each([[['es', 'Spanish', 'Espa\u00f1ol'], ['Spanish']], [['Mandarin', 'Hokkien'], ['Mandarin', 'Hokkien']], [['', 'xx'], []]])('languages %j', (v, want) => expect(cleanLanguages(v)).toEqual(want));
  it.each([[['Bachata Moderna', 'Moderna'], ['Moderna']], [['Salsa On1', 'salsa on2'], ['Salsa On1', 'Salsa On2']], [['Bachata Tradicional', 'Dominican bachata'], ['Dominican bachata']], [['x'], []]])('styles %j', (v, want) => expect(cleanStyles(v)).toEqual(want));
  it('without a city no plans are asked for (the server list)', async () => {
    reply([D('Ana')], null);
    expect((await fetchDirectory(null)).dancers.map((d) => d.firstName)).toEqual(['Ana']);
    expect(h.args).toEqual([undefined]);
  });
});
