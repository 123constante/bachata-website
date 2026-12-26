// @vitest-environment jsdom
/**
 * P738 B23, page level: a dancer on a later date's page reads and joins THAT night's guest list, and
 * the card says which night it is. Real hooks and card; only the network and the other tiles are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  snapshots: {} as Record<string, unknown>,
  rpc: vi.fn(),
  toast: vi.fn(),
  Null: () => null,
}));
vi.mock('@/lib/featureFlags', () => ({ flags: {} }));
vi.mock('@/lib/confetti', () => ({ triggerMicroConfetti: () => {} }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { auth: {}, rpc: h.rpc, channel: () => channel, removeChannel: () => {} } };
});
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BentoGrid: ({ hiddenBlocks, renderBlock }: { hiddenBlocks: Set<string>; renderBlock: (id: string) => ReactNode }) =>
    hiddenBlocks.has('guest') ? null : <div data-testid="guest">{renderBlock('guest')}</div>,
  BLOCK_COLORS: {}, BLOCK_TITLES: { guest: 'Guest list' },
}));
vi.mock('@/modules/event-page/bento/blocks/MusicStylesRow', () => ({ MusicStylesRow: h.Null }));
vi.mock('@/modules/event-page/sections/MoreEventsSection', () => ({ MoreEventsSection: h.Null }));
vi.mock('@/modules/event-page/bento/modals/AddToCalendarChooser', () => ({ AddToCalendarChooser: h.Null }));
vi.mock('@/modules/event-page/bento/EventTopBoxes', () => ({ EventShareButton: h.Null, EventTopBoxes: h.Null }));
vi.mock('@/modules/event-page/bento/EventStickyActionBar', () => ({ EventStickyActionBar: h.Null }));
vi.mock('@/modules/event-page/useRecordEventView', () => ({ useRecordEventView: () => {} }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({ useEventRaffleConfig: () => ({ config: null }) }));
vi.mock('@/hooks/useRaffleEventBox', async (real) => ({ ...(await real<object>()), useRaffleEventBox: () => null }));
vi.mock('@/modules/event-page/sections/EventScheduleGrid', () => ({
  useOccurrenceProgram: () => ({ data: [] }), useProgramItems: () => ({ data: [] }),
}));
vi.mock('@/modules/event-page/useEventPage', async () => {
  const { buildEventPageModel } = await import('@/modules/event-page/buildEventPageModel');
  return {
    useEventPage: (_e: string, occ: string) => {
      const snapshot = (h.snapshots[occ] ?? null) as never;
      return { snapshot, pageModel: buildEventPageModel({ snapshot, canEdit: false, isLoading: !snapshot, hasError: false }) };
    },
  };
});

import { BentoPage } from '../BentoPage';
import { asWallClock } from '@/lib/time/wallClock';

const DATES: Record<string, string> = { 'night-1': '2099-01-02', 'night-2': '2099-01-09' };
const NAMES: Record<string, string[]> = { 'night-1': ['Ana'], 'night-2': ['Bea'] };
const snap = (id: string) => {
  const occ = {
    occurrenceId: id, startsAt: asWallClock(`${DATES[id]}T20:00:00Z`), endsAt: asWallClock(`${DATES[id]}T23:00:00Z`),
    localDate: asWallClock(DATES[id]), timezone: 'Europe/London', isCancelled: false, cancellationReasonLabel: null,
    isLive: false, isPast: false, isUpcoming: true,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  };
  return {
    eventId: 'e1', occurrenceId: id,
    event: {
      name: 'Bachata Picnic', description: null, date: DATES[id], type: 'party', timezone: 'Europe/London', citySlug: 'london',
      location: null, status: 'published', lifecycleStatus: 'live', isPublished: true, createdBy: null, imageUrl: null,
      posterUrl: null, galleryUrls: [], musicStyles: [], paymentMethods: null, level: null, keyTimes: null, metaDataPublic: {},
      tickets: [], promoCodes: [],
      actions: { ticketUrl: null, websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
    },
    organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences: [occ], occurrenceEffective: occ,
    locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
    attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
  };
};

type Args = { p_occurrence_id?: string; p_first_name?: string };
let nightDate: (id: string) => string | undefined;
let enabled: boolean;
let submitReply: () => Promise<unknown>;
const nightsOf = (rpc: string) => h.rpc.mock.calls.filter(([n]) => n === rpc).map(([, a]) => (a as Args).p_occurrence_id);
const okReply = () => Promise.resolve({ data: { ok: true, entry_id: 'x1', status: 'active' }, error: null });

beforeEach(() => {
  h.rpc.mockReset(); h.toast.mockReset();
  h.snapshots = { 'night-1': snap('night-1'), 'night-2': snap('night-2') };
  nightDate = (id) => DATES[id]; enabled = true; submitReply = okReply;
  h.rpc.mockImplementation((name: string, args: Args) => {
    if (name === 'submit_guest_list_entry') return submitReply();
    if (name !== 'get_event_guest_list') return Promise.resolve({ data: null, error: null });
    const id = args.p_occurrence_id ?? 'night-1'; // the live server: no night = the next one
    return Promise.resolve({
      data: enabled ? {
        enabled: true, cutoff_passed: false, config: {}, capacity_max: null, waitlist_enabled: null, spots_left: null,
        entries: NAMES[id].map((first_name) => ({ first_name, created_at: '2026-12-01T10:00:00Z', status: 'active' })),
        occurrence_p5_id: `p5-${id}`, night_date: nightDate(id),
      } : { enabled: false, entries: [] },
      error: null,
    });
  });
});
afterEach(cleanup);

const open = (first: string) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const at = (id: string) => (
    <MemoryRouter><QueryClientProvider client={qc}><BentoPage eventId="e1" occurrenceId={id} /></QueryClientProvider></MemoryRouter>
  );
  const view = render(at(first));
  return { go: (id: string) => view.rerender(at(id)) };
};
const box = () => screen.getByPlaceholderText<HTMLInputElement>('Enter your first name');
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });
const add = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add My Name' })); });

describe('guest list on the night on screen', () => {
  it('a later date: read and save send that night, and the card and confirmation name it', async () => {
    open('night-2');
    expect(await screen.findByText('Bea')).toBeTruthy();
    expect(screen.getByText('Guest list for Fri 9 Jan')).toBeTruthy();
    type('Zoe');
    await add();
    expect(new Set(nightsOf('get_event_guest_list'))).toEqual(new Set(['night-2']));
    expect(nightsOf('submit_guest_list_entry')).toEqual(['night-2']);
    expect(screen.getByRole('status').textContent).toMatch(/See you on Fri 9 Jan! Show your name at the door\./);
    expect(box().value).toBe('');
  });

  it('a stale ?occurrenceId: only the night the page resolved is asked about', async () => {
    const { go } = open('stale');
    await act(async () => {});
    expect(nightsOf('get_event_guest_list')).toEqual([]); // still loading: nothing asked
    h.snapshots.stale = h.snapshots['night-2'];
    go('stale');
    expect(await screen.findByText('Bea')).toBeTruthy();
    type('Zoe');
    await add();
    expect(new Set([...nightsOf('get_event_guest_list'), ...nightsOf('submit_guest_list_entry')])).toEqual(new Set(['night-2']));
  });

  it.each([true, false])('switching night (next night already loaded: %s) keeps the typed name only', async (loaded) => {
    const { go } = open('night-1');
    await screen.findByText('Ana');
    type('Ana');
    await add(); // same name: the collision card opens
    expect(screen.getByRole('status')).toBeTruthy();
    const next = h.snapshots['night-2'];
    if (!loaded) { delete h.snapshots['night-2']; go('night-2'); h.snapshots['night-2'] = next; }
    go('night-2');
    await screen.findByText('Bea');
    expect(screen.queryByText('Ana')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(box().value.trim()).toBe('Ana');
  });

  it.each([
    ['no signal', () => Promise.resolve({ data: null, error: new Error('Failed to fetch') })],
    ['night over', () => Promise.resolve({ data: { ok: false, reason: 'past' }, error: null })],
  ])('%s: the typed name stays and a message shows', async (_n, reply) => {
    submitReply = reply;
    open('night-2');
    await screen.findByText('Bea');
    type('Zoe');
    await add();
    await waitFor(() => expect(h.toast).toHaveBeenCalledTimes(1));
    expect(box().value).toBe('Zoe');
    expect(screen.queryByText('Zoe')).toBeNull();
  });

  it('phone offline: the save fails out loud instead of waiting', async () => {
    submitReply = () => Promise.resolve({ data: null, error: new Error('Failed to fetch') });
    open('night-2');
    await screen.findByText('Bea');
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => { window.dispatchEvent(new Event('offline')); });
    type('Zoe');
    await add();
    await waitFor(() => expect(h.toast).toHaveBeenCalledTimes(1));
    expect(box().value).toBe('Zoe');
    online.mockRestore();
    act(() => { window.dispatchEvent(new Event('online')); });
  });

  it.each([
    [{ ok: false, reason: 'duplicate_name' }, { description: 'Zoe was not added for Fri 2 Jan.' }],
    [{ ok: true, entry_id: 'x1', status: 'active' }, { title: 'Zoe is on the guest list', description: 'For Fri 2 Jan.' }],
  ])('an answer after leaving the night is said out loud, not on the new night: %o', async (data, said) => {
    let settle: (v: unknown) => void = () => {};
    submitReply = () => new Promise((r) => { settle = r; });
    const { go } = open('night-1');
    await screen.findByText('Ana');
    type('Zoe');
    await add();
    go('night-2');
    await screen.findByText('Bea');
    await act(async () => { settle({ data, error: null }); });
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining(said));
    expect(screen.queryByRole('status')).toBeNull();
    expect(box().value).toBe('Zoe');
  });

  it('no date in the answer: the old wording', async () => {
    nightDate = () => undefined;
    open('night-2');
    await screen.findByText('Bea');
    expect(screen.getByText('Guest list')).toBeTruthy();
    type('Zoe');
    await add();
    expect(screen.getByRole('status').textContent).toMatch(/See you at the event!/);
  });

  it('a night with the list off shows no card', async () => {
    enabled = false;
    open('night-2');
    await waitFor(() => expect(nightsOf('get_event_guest_list')).toEqual(['night-2']));
    await act(async () => {});
    expect(screen.queryByTestId('guest')).toBeNull();
  });
});
