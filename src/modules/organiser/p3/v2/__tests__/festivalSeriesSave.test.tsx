// @vitest-environment jsdom
/** A festival's public page reads description, poster and gallery from the event, so its saves must write the event. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ format: 'festival' }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(),
  fetchDateDetail: async () => ({ venueId: null, venueOverride: null, descriptionOverride: 'Old night words', coverImageOverride: 'https://x/old.jpg', coverImageUrl: 'https://x/old.jpg', galleryOverride: null, ticketUrl: null }),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: [], sessionPeople: [] }),
}));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('../NightVideo', () => ({ NightVideo: () => null }));
vi.mock('../FlyerSheet', () => ({
  FlyerSheet: (p: { mode: string; flyer: string | null; gallery: string[]; changed?: boolean; onFlyer: (u: string, l: string) => Promise<unknown>; onGallery: (g: string[], l: string) => Promise<unknown>; onBoth: (u: string, g: string[], l: string) => Promise<unknown> }) => (
    <div data-testid="flyer-stub" data-mode={p.mode} data-flyer={p.flyer ?? ''} data-gallery={p.gallery.join(',')} data-changed={String(!!p.changed)}>
      <button data-testid="do-flyer" onClick={() => void p.onFlyer('https://x/new.jpg', 'Saved')} />
      <button data-testid="do-both" onClick={() => void p.onBoth('https://x/new.jpg', ['https://x/g2.jpg'], 'Saved')} />
      <button data-testid="do-gallery" onClick={() => void p.onGallery(['https://x/g3.jpg'], 'Saved')} />
    </div>
  ),
}));
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: true, override_keys: ['description', 'cover_image_url'], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = () => ({
  series: { id: 's1', version: 7, format: h.format, name: 'Sun Fest', lifecycle_status: 'live', default_venue_id: null, default_description: 'Event words', default_cover_image_url: 'https://x/event.jpg' },
  dates: [date], gallery: ['https://x/g1.jpg'],
}) as unknown as EventWorkspace;
const body = (onSave: unknown) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <NightBody ws={ws()} date={date as never} onSave={onSave as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} />
  </MemoryRouter></QueryClientProvider>);
const okSave = () => vi.fn().mockResolvedValue({ ok: true });
type Step = { target: string; version: number; command: { kind: string; payload: Record<string, unknown> } };
const steps = (fn: ReturnType<typeof okSave>) => fn.mock.calls[0][0] as Step[];
const openAbout = () => {
  fireEvent.click(screen.getByTestId('nb-chip-about'));
  return screen.getByRole('textbox') as HTMLTextAreaElement;
};
const publish = () => fireEvent.click(screen.queryByTestId('about-publish') ?? screen.getByText('Done'));
afterEach(() => { cleanup(); h.format = 'festival'; });

describe('festival saves write the event', () => {
  it('the sheets show the event\u2019s values, not an old date override, and promise no single night', () => {
    body(okSave());
    const box = openAbout();
    expect(box.value).toBe('Event words');
    expect(screen.queryByText(/only\.|Back to usual/i)).toBeNull();
    cleanup();
    body(okSave());
    fireEvent.click(screen.getByTestId('nb-chip-flyer'));
    const f = screen.getByTestId('flyer-stub').dataset;
    expect([f.mode, f.flyer, f.gallery, f.changed]).toEqual(['oneOff', 'https://x/event.jpg', 'https://x/g1.jpg', 'false']);
  });
  it('About: one series step, a double tap saves once', async () => {
    let done: (v: unknown) => void = () => undefined;
    const save = vi.fn(() => new Promise((r) => { done = r; }));
    body(save);
    fireEvent.change(openAbout(), { target: { value: 'New words' } });
    publish(); publish();
    expect(save).toHaveBeenCalledTimes(1);
    const s = steps(save as never);
    expect(s).toHaveLength(1);
    expect([s[0].target, s[0].version, s[0].command.kind]).toEqual(['series', 7, 'series.upsert']);
    expect(s[0].command.payload).toEqual({ name: 'Sun Fest', default_description: 'New words' });
    done({ ok: true });
  });
  it('About: a failed save keeps the sheet and the typed text', async () => {
    body(vi.fn().mockResolvedValue({ ok: false, error: 'Not saved. Try again.' }));
    const box = openAbout();
    fireEvent.change(box, { target: { value: 'Typed' } });
    publish();
    await new Promise((r) => setTimeout(r, 0));
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Typed');
  });
  it.each([
    ['do-flyer', { default_cover_image_url: 'https://x/new.jpg' }],
    ['do-both', { default_cover_image_url: 'https://x/new.jpg', default_gallery: ['https://x/g2.jpg'] }],
    ['do-gallery', { default_gallery: ['https://x/g3.jpg'] }],
  ])('%s: one series step, no date override', async (button, payload) => {
    const save = okSave();
    body(save);
    fireEvent.click(screen.getByTestId('nb-chip-flyer'));
    fireEvent.click(screen.getByTestId(button));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(steps(save).map((s) => s.target)).toEqual(['series']);
    expect(steps(save)[0].command.payload).toEqual({ name: 'Sun Fest', ...payload });
  });
  it('a weekly event still saves About on the date', async () => {
    h.format = 'recurring';
    const save = okSave();
    body(save);
    await new Promise((r) => setTimeout(r, 20)); // the date detail loads
    expect(openAbout().value).toBe('Old night words');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'New words' } });
    publish();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(steps(save).map((s) => s.target)).toEqual(['occurrence']);
  });
});
