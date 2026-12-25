// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EventWorkspace } from '../../../events/eventModel';

const flag = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : k === 'organiserLookNight' ? flag.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => ({ run: vi.fn(), busy: false }) }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
import { EditorV2 } from '../EditorV2';
import { V2Sheet } from '../V2Sheet';

const date = (id: string, d: string, extra: Record<string, unknown> = {}) => ({
  id, occurrence_date: d, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...extra,
});
const ws = (format: string, dates: unknown[], status = 'live') => ({ series: { id: 's1', format, name: 'Thursdays', lifecycle_status: status }, dates }) as unknown as EventWorkspace;
const weekly = ['2026-11-26', '2026-12-03', '2026-12-10'].map((d, i) => date(`o${i}`, d, i === 1 ? { lifecycle_status: 'cancelled' } : {}));
const at = (w: EventWorkspace, url = '/e') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); flag.on = false; });

const FACES: Array<[string, () => EventWorkspace, string]> = [
  ['weekly this-night', () => ws('recurring', weekly), '/e'],
  ['every-date tab', () => ws('recurring', weekly), '/e?tab=every'],
  ['one-off', () => ws('one_off', [date('x', '2026-12-05')]), '/e'],
  ['cancelled night', () => ws('recurring', weekly), '/e?night=o1'],
  ['draft (GoLiveBar)', () => ws('recurring', weekly, 'draft'), '/e'],
  ['no dates', () => ws('recurring', []), '/e'],
];

describe('Editor look (flag organiserLookNight)', () => {
  it.each(FACES)('flag on: %s root carries ev2-look', (_n, mk, url) => {
    flag.on = true;
    at(mk(), url);
    expect(screen.getByTestId('ev2-page').classList.contains('ev2-look')).toBe(true);
  });
  it.each(FACES)('flag off: %s has no ev2-look anywhere', (_n, mk, url) => {
    at(mk(), url);
    expect(document.querySelector('.ev2-look')).toBeNull();
    expect(screen.getByTestId('ev2-page').className).toBe(_n.startsWith('draft') ? 'ev2 ev2-page v2-page evs-page ev2-draft' : 'ev2 ev2-page v2-page evs-page');
  });
  it('flag on: a sheet opens with ev2-look; flag off: it does not', () => {
    flag.on = true;
    render(<V2Sheet open title="T" onClose={() => undefined}>x</V2Sheet>);
    expect(screen.getByTestId('v2-sheet').className).toBe('ev2-sheet ev2-look');
    cleanup(); flag.on = false;
    render(<V2Sheet open title="T" onClose={() => undefined}>x</V2Sheet>);
    expect(screen.getByTestId('v2-sheet').className).toBe('ev2-sheet');
  });
  it('flag on: a sheet opened from the editor (All dates) carries ev2-look and stays portalled', () => {
    flag.on = true;
    at(ws('one_off', []));
    fireEvent.click(screen.getByTestId('ev2-add-date'));
    expect(screen.getByTestId('v2-sheet').classList.contains('ev2-look')).toBe(true);
  });
  it('flag off: same DOM as before for the editor (class list unchanged)', () => {
    at(ws('recurring', weekly));
    expect(document.body.innerHTML).not.toContain('ev2-look');
  });
  it('look.css never uses the old accent and never !important, everything scoped under .ev2-look', () => {
    const css = readFileSync(resolve(__dirname, '../look.css'), 'utf8');
    expect(css).not.toMatch(/#c2410c/i);
    expect(css).not.toContain('!important');
    const sels = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((b) => b.split('{')[0].trim()).filter((s) => s && !s.startsWith('@'));
    for (const s of sels) for (const part of s.replace(/:is\([^)]*\)/g, ':is()').split(',')) expect(part.trim()).toContain('.ev2-look');
    expect(css).toContain('#f0703a');
    expect(css).toContain('#a8461a');
  });
  it('look.css restyles disabled Save and Undo, and the .v2-btn (Put it live)', () => {
    const css = readFileSync(resolve(__dirname, '../look.css'), 'utf8');
    expect(css).toMatch(/\.ev2-look[^{]*\[data-testid="v2-save"\]:disabled[^{]*\{[^}]*opacity: \.5/);
    expect(css).toMatch(/\.ev2-look[^{]*\[data-testid="v2-undo"\]:disabled[^{]*\{[^}]*opacity: \.5/);
    expect(css).toMatch(/\.ev2-look \.v2-btn \{[^}]*#f0703a/);
    expect(css).toMatch(/\.ev2-look \.v2-btn:disabled/);
  });
  it('flag on: the draft GoLive button sits inside .ev2-look', () => {
    flag.on = true;
    at(ws('recurring', weekly, 'draft'));
    expect(screen.getByTestId('golive-btn').closest('.ev2-look')).not.toBeNull();
  });
});
