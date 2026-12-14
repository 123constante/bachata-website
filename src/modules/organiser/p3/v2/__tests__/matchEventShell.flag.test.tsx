// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
}));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
import { EditorV2 } from '../EditorV2';
import { pillOf } from '../EventShell';

const date = (id: string, d: string, extra: Record<string, unknown> = {}) => ({
  id, occurrence_date: d, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...extra,
});
const ws = (format: string, dates: unknown[], series: Record<string, unknown> = {}) =>
  ({ series: { id: 's1', format, name: 'Fridays', lifecycle_status: 'live', slug: 'fridays', ...series }, dates }) as unknown as EventWorkspace;
const weekly = [date('a', '2026-12-04'), date('b', '2026-12-11'), date('c', '2026-12-18', { lifecycle_status: 'cancelled' })];
function Where() { const l = useLocation(); return <output data-testid="where">{l.search}</output>; }
import { EventShell } from '../EventShell';
const at = (w: EventWorkspace, url = '/e') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><EditorV2 ws={w} /><Where /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); hoisted.on = false; });

describe('flag off', () => {
  it('keeps tabs, chips, title and back link', () => {
    at(ws('recurring', weekly));
    expect(screen.getByTestId('ev2-back')).toBeTruthy();
    expect(screen.getByTestId('ev2-tab-night')).toBeTruthy();
    expect(screen.getByTestId('ev2-chips')).toBeTruthy();
    expect(screen.getByTestId('ev2-title')).toBeTruthy();
    expect(screen.queryByTestId('evs-foot')).toBeNull();
  });
});

describe('pillOf', () => {
  const rows: Array<[string, string, string | null]> = [
    ['live', 'Live', '#e6f4ea'], ['paused', 'Paused', '#b3261e'], ['draft', 'Draft', '#e8e2dc'], ['ended', 'Finished', '#e8e2dc'],
    ['rejected', 'Not approved', '#e8e2dc'], ['pending_review', 'Being checked', '#e8e2dc'],
  ];
  it.each(rows)('%s', (lc, word, bg) => {
    const p = pillOf(lc, false);
    expect(p?.word).toBe(word);
    expect(p?.bg).toBe(bg);
  });
  it('draft-like rows do not wrap; live does not set nowrap', () => {
    expect(pillOf('draft', false)?.nowrap).toBe(true);
    expect(pillOf('live', false)?.nowrap).toBeUndefined();
  });
  it('unknown shows nothing; cancelled night wins', () => {
    expect(pillOf('weird', false)).toBeNull();
    expect(pillOf('live', true)).toMatchObject({ word: 'Cancelled', bg: '#b3261e', color: '#fff' });
  });
});

describe('flag on', () => {
  it('drops tabs, chips, title, back link; weekly night heading and arrows', () => {
    hoisted.on = true;
    at(ws('recurring', weekly));
    expect(screen.queryByTestId('ev2-back')).toBeNull();
    expect(screen.queryByTestId('ev2-tab-night')).toBeNull();
    expect(screen.queryByTestId('ev2-chips')).toBeNull();
    expect(screen.queryByTestId('ev2-title')).toBeNull();
    expect(screen.getByTestId('evs-l1').textContent).toBe('Fri 4 Dec');
    expect(screen.getByTestId('evs-l2').textContent).toBe('Fridays');
    expect(screen.getByTestId('evs-pill').textContent).toBe('Live');
    expect((screen.getByTestId('evs-prev') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('evs-next'));
    expect(screen.getByTestId('where').textContent).toBe('?night=b');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Fri 11 Dec');
    expect(screen.getByTestId('evs-share').textContent).toBe('Share Fri 11 Dec');
    fireEvent.click(screen.getByTestId('evs-next'));
    expect((screen.getByTestId('evs-next') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('evs-pill').textContent).toBe('Cancelled');
    fireEvent.click(screen.getByTestId('evs-prev'));
    expect(screen.getByTestId('where').textContent).toBe('?night=b');
  });
  it('night footer link carries occurrenceId', () => {
    hoisted.on = true;
    at(ws('recurring', weekly), '/e?night=b');
    expect(screen.getByTestId('evs-see').getAttribute('href')).toContain('occurrenceId=b');
  });
  it('every view heading, no arrows, Share the event, sheet copy', () => {
    hoisted.on = true;
    at(ws('recurring', weekly), '/e?tab=every');
    expect(screen.getByTestId('evs-l1').textContent).toBe('Every Friday');
    expect(screen.queryByTestId('evs-prev')).toBeNull();
    expect(screen.getByTestId('evs-share').textContent).toBe('Share the event');
    expect(screen.getByTestId('evs-see').getAttribute('href')).not.toContain('occurrenceId');
    fireEvent.click(screen.getByTestId('evs-share'));
    expect(screen.getByTestId('v2-sheet').className).toContain('ses-sheet');
    expect(screen.getByTestId('evs-share-whatsapp').className).toBe('ses-main');
    expect(screen.getByTestId('evs-share-copy').className).toBe('ses-ghost');
    expect(decodeURIComponent(screen.getByTestId('evs-share-whatsapp').getAttribute('href') ?? '')).toContain('/event/');
    expect(screen.queryByTestId('evs-share-link')).toBeNull();
    expect(screen.getByTestId('evs-share-copy').textContent).toBe('Copy link');
  });
 it('Every view share link has no occurrenceId, even with sheetLink; sheet title matches button', () => {
    hoisted.on = true;
    at(ws('recurring', weekly), '/e?tab=every');
    fireEvent.click(screen.getByTestId('evs-share'));
    expect(decodeURIComponent(screen.getByTestId('evs-share-whatsapp').getAttribute('href') ?? '')).not.toContain('occurrenceId');
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Share');
  });
  it('Every view keeps ref from sheetLink and drops occurrenceId', () => {
    const w = ws('recurring', weekly);
    render(<MemoryRouter initialEntries={['/e?tab=every']}><EventShell ws={w} weekly every picked={null} coming={[]} day="Friday" onPick={() => {}} sheetLink="https://x.test/event/1?ref=abc&occurrenceId=x" /></MemoryRouter>);
    fireEvent.click(screen.getByTestId('evs-share'));
    const t = decodeURIComponent(screen.getByTestId('evs-share-whatsapp').getAttribute('href') ?? '');
    expect(t).toContain('ref=abc');
    expect(t).not.toContain('occurrenceId');
  });
  it('date line is an h1; Link copied words change and clear when the sheet closes', async () => {
    hoisted.on = true;
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    at(ws('recurring', weekly), '/e?night=b');
    expect(screen.getByTestId('evs-l1').tagName).toBe('H1');
    fireEvent.click(screen.getByTestId('evs-share'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Share');
    fireEvent.click(screen.getByTestId('evs-share-copy'));
    await waitFor(() => expect(screen.getByTestId('evs-share-copy').textContent).toBe('Link copied'));
    expect(screen.queryByTestId('evs-share-link')).toBeNull();
    expect(screen.queryByTestId('evs-share-msg')).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('evs-share'));
    expect(screen.getByTestId('evs-share-copy').textContent).toBe('Copy link');
  });
  it('copy refused: link box and message show', async () => {
    hoisted.on = true;
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
    at(ws('recurring', weekly), '/e?night=b');
    fireEvent.click(screen.getByTestId('evs-share'));
    expect(screen.queryByTestId('evs-share-link')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-share-copy'));
    expect((await screen.findByTestId('evs-share-msg')).textContent).toBe('Select the link to copy it');
    expect(screen.getByTestId('evs-share-link').textContent).toContain('/event/');
    expect(screen.getByTestId('evs-share-copy').textContent).toBe('Copy link');
  });
  it('See it in the sheet goes where the footer button goes; WhatsApp opens in a new tab', () => {
    hoisted.on = true;
    at(ws('recurring', weekly), '/e?night=b');
    fireEvent.click(screen.getByTestId('evs-share'));
    const see = screen.getByTestId('evs-share-see');
    expect(see.getAttribute('href')).toBe(screen.getByTestId('evs-see').getAttribute('href'));
    expect(see.getAttribute('target')).toBe('_blank');
    const wa = screen.getByTestId('evs-share-whatsapp');
    expect(wa.getAttribute('href')).toContain('https://wa.me/?text=');
    expect(wa.getAttribute('target')).toBe('_blank');
    expect(wa.getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('one-off: date heading, no arrows; no date: name only', () => {
    hoisted.on = true;
    at(ws('one_off', [date('o', '2026-12-19')], { name: 'Gala' }));
    expect(screen.getByTestId('evs-l1').textContent).toBe('Sat 19 Dec');
    expect(screen.queryByTestId('evs-prev')).toBeNull();
    expect(screen.getByTestId('evs-share').textContent).toBe('Share Sat 19 Dec');
    cleanup();
    at(ws('one_off', [], { name: 'Gala' }));
    expect(screen.getByTestId('evs-l1').textContent).toBe('Gala');
    expect(screen.queryByTestId('evs-l2')).toBeNull();
    expect(screen.getByTestId('ev2-add-date')).toBeTruthy();
  });
  it('draft: buttons disabled with the reason', () => {
    hoisted.on = true;
    at(ws('one_off', [], { lifecycle_status: 'draft' }));
    expect((screen.getByTestId('evs-see') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('evs-share') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('evs-why').textContent).toBe('Dancers can see it once it is live.');
    expect(screen.getByTestId('evs-pill').textContent).toBe('Draft');
  });
});

describe('frame css', () => {
  const css = readFileSync('src/modules/organiser/p3/v2/eventShell.css', 'utf8');
  it('hides tab bar and exit bar, scoped to the page', () => {
    expect(css).toContain('.p3-frame:has(.evs-page) .r4-exit, .p3-frame:has(.evs-page) .r4-tabs { display: none; }');
  });
  it('lifts Put it live bar and toast above the footer', () => {
    expect(css).toContain('.p3-frame:has(.evs-page) { --tabbar-h: 73px; }');
    expect(css).toMatch(/\.p3-frame:has\(\.evs-page\) \.v2-toast \{ bottom: calc\(var\(--tabbar-h\)/);
  });
  it('page padding and specificity', () => {
    expect(css).toContain('.p3-frame .ev2.ev2-page.evs-page {');
    expect(css).toContain('padding: 10px 16px 16px; gap: 0; }');
    expect(css).not.toContain('.evs-page:has(.evs-why)');
    expect(css).toContain('.p3-frame:has(.evs-why) { --tabbar-h: 120px; }');
  });
});
