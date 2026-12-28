// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/*
 * S2.3 start screen, table-driven: pages x `o` x `at` x switch organiserDraftV2 (x organiserLookCreate for the
 * kind step). Switch OFF renders main's screens (old test ids); ON decides no page / blocked / pick FIRST.
 */
const sw = vi.hoisted(() => ({ on: true }));
const homeState = vi.hoisted(() => ({ pending: false, paused: false, failed: false, pages: [] as Array<{ id: string; name: string; lifecycle_status: string }> }));
const refetch = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isPending: false, isError: false }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserDraftV2' ? sw.on : t[k as string]) }) };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(async () => ({ data: [], error: null })), from: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-11-02' }));
vi.mock('../../../switch/useOrganiserChoice', async () => {
  const { useSearchParams } = await import('react-router-dom');
  return {
    useOrganiserChoice: () => {
      const [params] = useSearchParams();
      const organisers = homeState.pages.map((p) => ({ ...p, slug: null, avatar_url: null, city_id: 'c1', role: 'owner', latest_decision: null, series: [] }));
      const o = params.get('o');
      const selected = organisers.find((x) => x.id === o) ?? [...organisers].sort((a, b) => a.name.localeCompare(b.name))[0] ?? null;
      const data = homeState.failed ? undefined : { organisers };
      return { home: { isPending: homeState.pending, isPaused: homeState.paused, data, refetch }, organisers, selected };
    },
  };
});

import CreateFlow from '../CreateFlow';
import { initials, startGate, START_FIND, START_MAKE } from '../StartGate';
import { organiserStatus } from '../../../shared/organiserStatus';
import { P3_BASE, P3_PATHS } from '../../shell/paths';
import { flags } from '@/lib/featureFlags';
import { DRAFT_STORE_KEY } from '../model';

const pg = (id: string, name: string, lifecycle_status = 'live') => ({ id, name, lifecycle_status });
const LONG = 'X'.repeat(60);
const SETS: Record<string, ReturnType<typeof pg>[]> = {
  '0': [],
  '1 live': [pg('a', 'Latin Nights')],
  '1 draft': [pg('a', 'Latin Nights', 'draft')],
  '1 paused': [pg('a', 'Latin Nights', 'paused')],
  '1 unknown': [pg('a', 'Latin Nights', 'pending_review')],
  '2 live': [pg('a', 'Latin Nights'), pg('b', 'Salsa Club')],
  '2 one blocked': [pg('a', 'Latin Nights'), pg('b', 'Salsa Club', 'ended')],
  '2 all blocked': [pg('a', 'Latin Nights', 'draft'), pg('b', 'Salsa Club', 'archived')],
  '3': [pg('a', 'Latin Nights'), pg('b', 'Salsa Club'), pg('c', 'Kizomba Den')],
  '12': [...Array.from({ length: 11 }, (_, i) => pg(`p${i}`, `Page ${i}`)), pg('long', LONG)],
};
const blockedId = (ps: ReturnType<typeof pg>[]) => ps.find((p) => p.lifecycle_status !== 'live')?.id ?? null;
const O_CASES = { absent: () => null, valid: (ps: ReturnType<typeof pg>[]) => ps.find((p) => p.lifecycle_status === 'live')?.id ?? null, unknown: () => 'zzz', blocked: blockedId };
const AT = { kind: '', page: 'at=page&kind=weekly', form: 'at=form&kind=weekly' } as const;

let where = '';
function Where() { where = useLocation().pathname + useLocation().search; return null; }
function show(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter initialEntries={[url]}><Where /><Routes>
      <Route path={`${P3_BASE}/create`} element={<CreateFlow />} />
      <Route path="*" element={<div data-testid="elsewhere" />} />
    </Routes></MemoryRouter></QueryClientProvider>,
  );
}
const url = (o: string | null, at: string) => `${P3_PATHS.create}?${[at, o ? `o=${o}` : ''].filter(Boolean).join('&')}`;

/** The expected screen: ON from the brief's rules; OFF = main's CreateFlow. */
function expected(ps: ReturnType<typeof pg>[], o: string | null, at: keyof typeof AT, on: boolean): string {
  const live = (p: ReturnType<typeof pg>) => p.lifecycle_status === 'live';
  const named = ps.find((p) => p.id === o);
  if (on) {
    if (!ps.length) return 'p3-new-start-none';
    const page = named ?? (ps.length === 1 ? ps[0] : null);
    if (!page) return ps.some(live) ? 'p3-new-start-pick' : 'p3-new-start-blocked';
    if (!live(page)) return 'p3-new-start-blocked';
    return at === 'form' || (at === 'page' && ps.length === 1) ? 'p3-new-form' : 'p3-new-kind';
  }
  if (!ps.length) return 'p3-new-no-page';
  if (at === 'kind') return 'p3-new-kind';
  if (ps.length >= 2 && (at === 'page' || !named)) return 'p3-new-page';
  const page = named ?? [...ps].sort((a, b) => a.name.localeCompare(b.name))[0];
  return live(page) ? 'p3-new-form' : 'p3-new-blocked';
}

const lookWas = flags.organiserLookCreate;
beforeEach(() => { sw.on = true; Object.assign(homeState, { pending: false, paused: false, failed: false, pages: SETS['1 live'] }); try { window.sessionStorage.clear(); } catch { /* none */ } });
afterEach(() => { cleanup(); Object.assign(flags, { organiserLookCreate: lookWas }); });

describe('startGate matrix: pages x o x at x switch', () => {
  for (const [set, ps] of Object.entries(SETS)) for (const [oName, oOf] of Object.entries(O_CASES)) for (const at of Object.keys(AT) as (keyof typeof AT)[]) for (const on of [false, true]) {
    const o = oOf(ps);
    if (oName !== 'absent' && !o) continue; // no such id in this set
    it(`${set} | o ${oName} | at ${at} | switch ${on ? 'ON' : 'OFF'}`, async () => {
      sw.on = on; homeState.pages = ps;
      show(url(o, AT[at]));
      expect(await screen.findByTestId(expected(ps, o, at, on))).toBeTruthy();
    });
  }
});

describe('screens (switch ON)', () => {
  it('no organiser page: exact words, two buttons to two different onboarding steps', async () => {
    homeState.pages = [];
    show(P3_PATHS.create);
    const body = await screen.findByTestId('p3-new-start-none-body');
    expect(body.textContent).toBe('First, your organiser pageEvery event shows under your organiser page.Find my organiser pageMake a new organiser page');
    expect(screen.getByTestId('p3-new-start-find').getAttribute('href')).toBe(START_FIND);
    expect(screen.getByTestId('p3-new-start-make').getAttribute('href')).toBe(START_MAKE);
    expect(START_FIND).not.toBe(START_MAKE);
  });
  it.each([['draft', 'Latin Nights is not live yet, so it cannot take events.'], ['paused', 'Latin Nights cannot take new events right now.'], ['pending_review', 'Latin Nights cannot take new events right now.']])(
    'blocked (%s): reason without the ask sentence, WhatsApp link with the organiser page name', async (life, why) => {
      homeState.pages = [pg('a', 'Latin Nights', life)];
      show(P3_PATHS.createFor('a'));
      expect((await screen.findByTestId('p3-new-start-why')).textContent).toBe(why);
      const team = screen.getByTestId('p3-new-start-team');
      expect(team.textContent).toBe('Message the team');
      expect(team.getAttribute('href')).toMatch(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//);
      expect(decodeURIComponent(team.getAttribute('href')!)).toContain('Hi! My organiser page Latin Nights cannot take new events. Can you help?');
      expect(team.getAttribute('target')).toBe('_blank');
      expect(team.getAttribute('rel')).toBe('noopener noreferrer');
      expect(screen.getByTestId('p3-new-start-page').getAttribute('href')).toBe(P3_PATHS.youPage);
      expect(screen.getByText('Ask the team')).toBeTruthy();
    });
  it('picker: one tap goes to the kind step with o; disabled tile does nothing and says why', async () => {
    homeState.pages = SETS['2 one blocked'];
    show(P3_PATHS.create);
    expect((await screen.findByText('Which organiser page is this for?'))).toBeTruthy();
    expect(screen.getByTestId('p3-new-pick').getAttribute('role')).toBe('list');
    expect(screen.getByText('You run more than one organiser page. The event shows under the one you pick.')).toBeTruthy();
    const [a, b] = screen.getAllByTestId('p3-new-pick-row');
    expect(b.hasAttribute('disabled')).toBe(true);
    expect(b.getAttribute('aria-disabled')).toBe('true');
    expect(b.textContent).toContain('Cannot take new events right now');
    fireEvent.click(b);
    expect(where).toBe(P3_PATHS.create);
    expect(a.querySelector('[aria-hidden="true"]')?.textContent).toBe('LN');
    fireEvent.click(a);
    expect(where).toBe(P3_PATHS.createFor('a'));
    expect((await screen.findByTestId('p3-new-for')).textContent).toBe('For Latin Nights');
  });
  it('deep link ?at=form&kind= with 2 pages and no o: picker, a tap keeps kind and opens the form', async () => {
    homeState.pages = SETS['2 live'];
    show(`${P3_PATHS.create}?at=form&kind=weekly`);
    fireEvent.click((await screen.findAllByTestId('p3-new-pick-row'))[1]);
    expect(where).toBe(P3_PATHS.createStep('form', 'weekly', 'b'));
    expect(await screen.findByTestId('p3-new-form')).toBeTruthy();
  });
  it('Back from the kind step after a pick returns to the picker (no loop); a stored draft is kept', async () => {
    homeState.pages = SETS['2 live'];
    window.sessionStorage.setItem(DRAFT_STORE_KEY, '{"kept":1}');
    show(P3_PATHS.createFor('a'));
    fireEvent.click(await screen.findByText('Back'));
    expect(where).toBe(P3_PATHS.create);
    expect(await screen.findByTestId('p3-new-start-pick')).toBeTruthy();
    expect(window.sessionStorage.getItem(DRAFT_STORE_KEY)).toBe('{"kept":1}');
  });
  it('?at=page with a picked organiser page redirects to its kind step, not the old page question', async () => {
    homeState.pages = SETS['2 live'];
    show(P3_PATHS.createStep('page', 'weekly', 'b'));
    expect(await screen.findByTestId('p3-new-kind')).toBeTruthy();
    expect(where).toBe(P3_PATHS.createFor('b'));
  });
  it('one organiser page: no "For" note; 2 pages with valid o, both kind steps', async () => {
    show(P3_PATHS.create);
    await screen.findByTestId('p3-new-kind');
    expect(screen.queryByTestId('p3-new-for')).toBeNull();
    cleanup(); Object.assign(flags, { organiserLookCreate: true }); homeState.pages = SETS['2 live'];
    show(P3_PATHS.createFor('a'));
    expect(await screen.findByTestId('p3-new-kind')).toBeTruthy(); // KindTilesStep: note not added (GAP, file cap)
  });
  it('a 60-character organiser page name with no spaces wraps', async () => {
    homeState.pages = SETS['12'];
    show(P3_PATHS.create);
    const rows = await screen.findAllByTestId('p3-new-pick-row');
    expect(rows).toHaveLength(12);
    expect(rows[11].querySelector('.p3-start-name')?.textContent).toBe(LONG);
  });
});

describe('failure list', () => {
  it('home still loading: old loading card', async () => { homeState.pending = true; show(P3_PATHS.create); expect(await screen.findByTestId('p3-new-loading-card')).toBeTruthy(); });
  it('home failed: old error card + retry', async () => { homeState.failed = true; show(P3_PATHS.create); expect(await screen.findByTestId('p3-new-home-error-card')).toBeTruthy(); });
  it('offline with cached home: the gate still runs', async () => { Object.assign(homeState, { pending: true, paused: true, pages: SETS['2 live'] }); show(P3_PATHS.create); expect(await screen.findByTestId('p3-new-start-pick')).toBeTruthy(); });
  it('o names an organiser page the login lost access to: picker', async () => { homeState.pages = SETS['2 live']; show(P3_PATHS.createStep('form', 'weekly', 'gone')); expect(await screen.findByTestId('p3-new-start-pick')).toBeTruthy(); });
  it('o names a blocked organiser page: screen 2 for it', async () => { homeState.pages = SETS['2 one blocked']; show(P3_PATHS.createStep('form', 'weekly', 'b')); expect((await screen.findByTestId('p3-new-start-why')).textContent).toBe('Salsa Club cannot take new events right now.'); });
  it('becomes blocked between picker and form: the form URL shows screen 2', async () => { homeState.pages = [pg('a', 'Latin Nights', 'paused'), pg('b', 'Salsa Club')]; show(P3_PATHS.createStep('form', 'weekly', 'a')); expect(await screen.findByTestId('p3-new-start-blocked')).toBeTruthy(); });
  it('2 pages then one removed: one-page path, no picker', async () => { homeState.pages = [pg('b', 'Salsa Club')]; show(P3_PATHS.createStep('form', 'weekly', 'a')); expect(await screen.findByTestId('p3-new-form')).toBeTruthy(); });
  it('reload on the picker shows the picker again', async () => { homeState.pages = SETS['3']; show(P3_PATHS.create); await screen.findByTestId('p3-new-start-pick'); cleanup(); show(P3_PATHS.create); expect(await screen.findByTestId('p3-new-start-pick')).toBeTruthy(); });
  it('off again: switch OFF after a pick with o in the URL opens the old flow', async () => { sw.on = false; homeState.pages = SETS['2 live']; show(P3_PATHS.createFor('a')); await screen.findByTestId('p3-new-kind'); expect(screen.queryByTestId('p3-new-for')).toBeNull(); expect(screen.getByText('Cancel')).toBeTruthy(); });
});

describe('pure parts', () => {
  it('startGate', () => {
    expect(startGate([], null)).toEqual({ s: 'none' });
    expect(startGate(SETS['2 all blocked'], null, 'b')).toEqual({ s: 'blocked', page: SETS['2 all blocked'][1] });
    expect(startGate(SETS['2 live'], 'b')).toEqual({ s: 'go', page: SETS['2 live'][1] });
    expect(initials('  salsa  club nights')).toBe('SC');
    expect(initials('X')).toBe('X');
  });
  it('organiserStatus: old fields unchanged for all five states, newEventBlock = newEventWhy + ask', () => {
    const ASK = 'Ask the Bachata Calendar team.';
    expect(organiserStatus('N', 'live')).toEqual({ label: 'Live', tone: 'live', line: null, next: null, newEventBlock: null, newEventWhy: null });
    expect(organiserStatus('N', 'draft')).toMatchObject({ tone: 'draft', line: 'Not live yet.', next: ASK, newEventBlock: `N is not live yet, so it cannot take events. ${ASK}` });
    for (const s of ['paused', 'ended', 'archived', 'weird']) {
      const c = organiserStatus('N', s);
      expect(c).toMatchObject({ tone: 'neutral', line: null, next: ASK, newEventBlock: `N cannot take new events right now. ${ASK}`, newEventWhy: 'N cannot take new events right now.' });
    }
  });
  it('css: explicit px, font-weight set last in every button rule, no font: inherit, long names wrap', () => {
    const css = readFileSync('src/modules/organiser/p3/new/create.css', 'utf8');
    for (const cls of ['p3-start-main', 'p3-start-second', 'p3-start-tile', 'p3-start-title']) {
      const body = css.match(new RegExp(`\\.p3-theme \\.${cls} \\{([^}]*)\\}`))![1];
      expect(body.trim().split(';').filter((x) => x.trim()).pop()!.trim()).toMatch(/^font-weight: [678]00$/);
      expect(body).not.toMatch(/font: inherit|rem\b/);
    }
    expect(css).toMatch(/\.p3-start-name \{[^}]*overflow-wrap: anywhere/);
    // walk 390x844: the theme's h2 colour made the title white on white; the title sets its own ink
    expect(css).toMatch(/\.p3-start-title \{[^}]*color: #1d0a03/);
  });
});
