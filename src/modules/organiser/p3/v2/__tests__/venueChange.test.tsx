// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

/*
 * S6 and S7: no venue is saved until who holds a place is known, and an old flyer is asked about after it.
 * The real NightBody, EveryBody and OneDateSheet, with the RPC client answered here.
 */
const net = vi.hoisted(() => ({ rpc: vi.fn(), detail: vi.fn(), upload: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: net.rpc, auth: {}, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...(await orig<object>()), fetchDateDetail: (id: string) => net.detail(id), fetchDateDetailBatched: (id: string) => net.detail(id),
  fetchOccurrenceProgramme: () => new Promise(() => undefined), fetchCancellationReasons: async () => [],
}));
vi.mock('../../tickets/data', () => ({ useSeriesTypes: () => ({ data: [] }), useSummary: () => ({ isSuccess: false, isError: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [] }));
vi.mock('../../../events/media', () => ({ uploadEventPicture: (...a: unknown[]) => net.upload(...a) }));
vi.mock('../../../shared/publicVenues', async (orig) => ({ ...(await orig<object>()), useVenueOptions: () => ({ data: [
  { id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: null, address: '1 Old Street, London', postcode: 'W1 1AB' },
  { id: 'v2', name: 'Casa Dos', neighbourhood: 'Camden', city_name: null, address: '14 Example Road, London', postcode: 'E1 1AA' },
  { id: 'v3', name: 'Sala Tres', neighbourhood: 'Hoxton', city_name: null, address: null, postcode: null },
], isPending: false }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
/** The finder is another job's: here it is one button per venue, with its real contract (a refused save shows its line, else nothing). */
vi.mock('../VenueFind', () => ({ VenueFind: ({ onSave, onBack, onClose }: { onSave: (id: string) => Promise<{ ok: boolean; error?: string | null }>; onBack?: () => unknown; onClose: () => void }) => (
  <div data-testid="finder">
    <button type="button" data-testid="pick-v2" onClick={() => { void Promise.resolve(onSave('v2')).then((r) => { const el = document.querySelector('[data-testid="finder-error"]'); if (el && r?.ok === false) el.textContent = r.error ?? 'failed'; }); }}>pick</button>
    <button type="button" data-testid="pick-usual" onClick={() => { void onBack?.(); onClose(); }}>usual</button>
    <p data-testid="finder-error" />
  </div>
) }));
import { NightBody } from '../NightBody';
import { EveryBody } from '../EveryBody';
import { groupFrom, inverseOf, type WriteStep } from '../editorModel';
import { DateSheets } from '../../screens/DateSheet';
import { useFormVenue } from '../VenueChange';
import { useSaveNow } from '../saveNow';

type Reply = Record<string, unknown>;
const people = (over: Reply = {}): Reply => ({ ok: true, holders: 4, guest_list: 0, holders_all: 4, own_venue_dates: 0, flyer_url: 'https://x.test/old.jpg', flyer_hidden: false, ...over });
/** The check's answer when a venue is asked about, and when only the flyer is. */
let count: () => unknown;
let flyer: () => unknown;
let right: () => unknown;
const calls = (fn: string) => net.rpc.mock.calls.filter((c) => c[0] === fn).map((c) => c[1] as Reply);
const ok = (data: unknown) => ({ data, error: null });

const date = (over: Partial<WorkspaceDate> = {}) => ({ id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null, ...over }) as WorkspaceDate;
const detail = (over: Reply = {}) => ({ start: '19:30', end: '23:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, coverImageUrl: 'https://x.test/old.jpg', ticketUrlOverride: null, titleOverride: null, passesOverride: null, galleryOverride: null, gallery: [], cancelled: false, ...over });
const ws = (over: Reply = {}, series: Reply = {}) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } }, default_venue_id: 'v1', default_city_id: 'c1', default_cover_image_url: 'https://x.test/old.jpg', default_description: null, passes: [], removed_dates: [], ...series },
  dates: [date()], total: 1, gallery: [], program: [], musicStyles: [], organiserIds: [], endedOn: null, ...over,
}) as unknown as EventWorkspace;
const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } })}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);
type Saved = [WriteStep[], Reply[], string];
const saver = (result: Reply = { ok: true, error: null }) => vi.fn(async (..._a: unknown[]) => result as { ok: boolean; error: string | null });
const night = (w = ws(), d = date(), onSave = saver()) => {
  const onBack = saver();
  const v = wrap(<NightBody ws={w} date={d} onSave={onSave} onBack={onBack} onCancelNight={vi.fn()} onBringBack={vi.fn()} />);
  return { onSave, onBack, ...v };
};
const every = (w = ws(), saveNow = saver()) => { wrap(<EveryBody ws={w} day="Thursday" saveNow={saveNow} />); return saveNow; };
const openNight = async () => { await waitFor(() => expect((screen.getByTestId('nb-chip-venue') as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(screen.getByTestId('nb-chip-venue')); };
const pickNight = async () => { await openNight(); fireEvent.click(await screen.findByTestId('pick-v2')); };
const pickEvery = async () => { fireEvent.click(await screen.findByTestId('nb-chip-venue')); fireEvent.click(await screen.findByTestId('pick-v2')); };
const quiet = () => act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });

beforeEach(() => {
  count = () => ok(people()); flyer = () => ok(people()); right = () => ok({ ok: true });
  net.detail.mockReset().mockImplementation(async () => detail());
  net.upload.mockReset();
  net.rpc.mockReset().mockImplementation((fn: string, a: Reply) => {
    if (fn === 'organiser_venue_change_check_v1') return Promise.resolve().then(() => (a.p_venue_id ? count() : flyer()));
    if (fn === 'event_flyer_is_right_v1') return Promise.resolve().then(right);
    if (fn === 'occurrence_command_p5') return Promise.resolve(ok({ ok: true, new_version: 4 }));
    return new Promise(() => undefined);
  });
});
afterEach(cleanup);

describe('S6 one night', () => {
  it('nobody holds a place: saves as before, no sheet', async () => {
    count = () => ok(people({ holders: 0 }));
    const { onSave } = night();
    await pickNight();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(calls('organiser_venue_change_check_v1')).toContainEqual({ p_occurrence_id: 'o1', p_venue_id: 'v2' });
    expect(screen.queryByTestId('venue-confirm')).toBeNull();
  });
  it('people hold a place: the count shows first; a double tap sends one save', async () => {
    count = () => ok(people({ guest_list: 3 }));
    const { onSave } = night();
    await pickNight();
    expect((await screen.findByTestId('venue-confirm-people')).textContent).toBe('4 people have a place. We will email them.');
    expect(screen.getByTestId('venue-confirm-guests').textContent).toBe('3 on the guest list: tell them yourself.');
    expect(screen.getByTestId('venue-confirm').textContent).toContain('Club Uno to Casa Dos, 14 Example Road, London E1 1AA');
    expect(onSave).not.toHaveBeenCalled();
    const yes = screen.getByTestId('venue-confirm-yes');
    fireEvent.click(yes); fireEvent.click(yes);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await quiet();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect((onSave.mock.calls[0] as unknown as Saved)[0][0].command?.payload).toMatchObject({ venue_id: 'v2' });
  });
  it('only guests on the list: still asked', async () => {
    count = () => ok(people({ holders: 0, guest_list: 2 }));
    const { onSave } = night();
    await pickNight();
    await screen.findByTestId('venue-confirm-guests');
    expect(onSave).not.toHaveBeenCalled();
  });
  it('Keep, and Escape: the sheets close and nothing is sent', async () => {
    const { onSave } = night();
    await pickNight();
    fireEvent.click(await screen.findByTestId('venue-confirm-keep'));
    await waitFor(() => expect(screen.queryByTestId('finder')).toBeNull());
    await pickNight();
    await screen.findByTestId('venue-confirm-people');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('venue-confirm')).toBeNull());
    expect(onSave).not.toHaveBeenCalled();
  });
  it('leaving the page while it counts: a late answer saves nothing', async () => {
    let land: (v: unknown) => void = () => undefined;
    count = () => new Promise((r) => { land = r; });
    const { onSave, unmount } = night();
    await pickNight();
    expect(await screen.findByTestId('venue-confirm-counting')).toBeTruthy();
    expect((screen.getByTestId('venue-confirm-yes') as HTMLButtonElement).disabled).toBe(true);
    unmount();
    land(ok(people({ holders: 0 })));
    await quiet();
    expect(onSave).not.toHaveBeenCalled();
  });
  const refused: [string, () => unknown][] = [
    ['signed out', () => ({ data: null, error: { message: 'not_authenticated' } })],
    ['the function is not on the server', () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } })],
    ['no signal', () => { throw new TypeError('Failed to fetch'); }],
    ['a refusal in the reply', () => ok({ ok: false, code: 'forbidden' })],
    ['a reply with no count', () => ok({ ok: true, holders: null, guest_list: 0, holders_all: 0, own_venue_dates: 0 })],
    ['an empty reply', () => ok(null)],
  ];
  it.each(refused)('%s: nothing is saved, the picked venue is kept, Try again counts again', async (_n, reply) => {
    count = reply;
    const { onSave } = night();
    await pickNight();
    expect((await screen.findByTestId('venue-confirm-failed')).textContent).toContain('Nothing is saved. Your venue choice is kept.');
    expect(screen.queryByTestId('venue-confirm-yes')).toBeNull();
    expect(screen.getByTestId('venue-confirm').textContent).toContain('Casa Dos');
    expect(onSave).not.toHaveBeenCalled();
    count = () => ok(people({ holders: 1 }));
    fireEvent.click(screen.getByTestId('venue-confirm-retry'));
    expect((await screen.findByTestId('venue-confirm-people')).textContent).toContain('1 person has a place.');
  });
  it('Back to the usual venue is a venue change too: asked first', async () => {
    net.detail.mockImplementation(async () => detail({ venueId: 'v2', venueOverride: 'v2' }));
    const { onBack } = night(ws(), date({ override_keys: ['venue_id'], has_override: true }));
    await openNight();
    fireEvent.click(await screen.findByTestId('pick-usual'));
    fireEvent.click(await screen.findByTestId('venue-confirm-yes'));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    expect(calls('organiser_venue_change_check_v1')).toContainEqual({ p_occurrence_id: 'o1', p_venue_id: 'v1' });
  });
});

describe('S6 / S7 every week', () => {
  const own = (id: string, day: string) => date({ id, occurrence_date: day, version: 5, override_keys: ['venue_id', 'city_id'], has_override: true });
  const three = () => ws({ total: 5, dates: [date(), own('o2', '2026-12-03'), own('o3', '2026-12-10'), own('past', '2026-11-05'), { ...own('off', '2026-12-17'), lifecycle_status: 'cancelled' }] });
  it('no own-venue dates, nobody has a place: saves with no sheet', async () => {
    count = () => ok(people({ holders: 0 }));
    const save = every();
    await pickEvery();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(calls('organiser_venue_change_check_v1')).toContainEqual({ p_series_id: 's1', p_venue_id: 'v2' });
  });
  it('no own-venue dates, people: the count sheet, in every-week words', async () => {
    const save = every();
    await pickEvery();
    expect((await screen.findByTestId('venue-confirm')).textContent).toContain('Change the venue for every Thursday?');
    expect(save).not.toHaveBeenCalled();
  });
  it('box off: only the event is saved', async () => {
    count = () => ok(people({ holders: 0, holders_all: 2, own_venue_dates: 2 }));
    const save = every(three());
    await pickEvery();
    expect((await screen.findByTestId('every-venue-own')).textContent).toContain('2 dates keep their own venue.');
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect((save.mock.calls[0] as unknown as Saved)[0]).toHaveLength(1);
  });
  it('box on: the event and its coming own-venue dates go in ONE call, and Undo gives each its venue back', async () => {
    count = () => ok(people({ holders: 9, holders_all: 23, own_venue_dates: 2 }));
    net.detail.mockImplementation(async (id: string) => detail({ venueOverride: id === 'o2' ? 'v1' : 'v3' }));
    const save = every(three());
    await pickEvery();
    expect((await screen.findByTestId('every-venue-people')).textContent).toContain('9 people');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByTestId('every-venue-people').textContent).toContain('23 people');
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [steps, before] = save.mock.calls[0] as unknown as Saved;
    expect(steps.map((s) => [s.target, s.id, s.version])).toEqual([['series', 's1', 7], ['occurrence', 'o2', 5], ['occurrence', 'o3', 5]]);
    expect(groupFrom(steps, 0)).toHaveLength(3);
    expect(steps[1].command).toEqual({ kind: 'occurrence.set_override', payload: { venue_id: null, city_id: null } });
    const undo = steps.map((s, i) => inverseOf(s, before[i])?.command?.payload);
    expect(undo).toMatchObject([{ default_venue_id: 'v1' }, { venue_id: 'v1' }, { venue_id: 'v3' }]);
  });
  it('box on, one own-venue date is already at the new venue: the server does not count it, so it stays and the rest go', async () => {
    count = () => ok(people({ own_venue_dates: 1 }));
    net.detail.mockImplementation(async (id: string) => detail({ venueOverride: id === 'o2' ? 'v2' : 'v3' }));
    const save = every(three());
    await pickEvery();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect((save.mock.calls[0] as unknown as Saved)[0].map((s) => s.id)).toEqual(['s1', 'o3']);
  });
  it('the dates on screen are not the ones counted: nothing is saved', async () => {
    count = () => ok(people({ own_venue_dates: 5 }));
    const save = every(three());
    await pickEvery();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(screen.getByTestId('finder-error').textContent).toContain('Nothing was saved.'));
    expect(save).not.toHaveBeenCalled();
  });
  it('a failed check: the failed state, nothing saved', async () => {
    count = () => ({ data: null, error: { message: 'x' } });
    const save = every(three());
    await pickEvery();
    await screen.findByTestId('venue-confirm-failed');
    expect(save).not.toHaveBeenCalled();
  });
});

describe('S6 the words about Undo', () => {
  const UNDO = 'Undo before then and nothing is sent.';
  it('the night page and the Every tab have an Undo after the save: both sentences', async () => {
    night();
    await pickNight();
    expect((await screen.findByTestId('venue-confirm')).textContent).toContain(`The email goes 10 minutes after you save. ${UNDO}`);
    cleanup();
    every();
    await pickEvery();
    expect((await screen.findByTestId('venue-confirm')).textContent).toContain(`The email goes 10 minutes after you save. ${UNDO}`);
  });
  it('"Undo the changes to this date" has none either', async () => {
    net.detail.mockImplementation(async () => detail({ venueId: 'v2', venueOverride: 'v2' }));
    night(ws(), date({ has_override: true, override_keys: ['venue_id'] }));
    fireEvent.click(await screen.findByTestId('nc-link'));
    fireEvent.click(await screen.findByTestId('nc-undo'));
    const words = (await screen.findByTestId('venue-confirm')).textContent;
    expect(words).toContain('The email goes 10 minutes after you save.');
    expect(words).not.toContain('Undo before then');
  });
  it('the date sheet has none: only when the email goes', async () => {
    wrap(<DateSheets ws={ws()} today="2026-11-22" open={{ kind: 'date', id: 'o1' }} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('p3-date-act-details'));
    fireEvent.click(await screen.findByTestId('p3-own-where-edit'));
    fireEvent.click(await screen.findByTestId('pick-v2'));
    const words = (await screen.findByTestId('venue-confirm')).textContent;
    expect(words).toContain('The email goes 10 minutes after you save.');
    expect(words).not.toContain('Undo');
  });
});

describe('S7 the old flyer', () => {
  const hide = () => { flyer = () => ok(people({ flyer_hidden: true })); };
  const changed = async (onSave = saver()) => {
    count = () => ok(people({ holders: 0 }));
    const v = night(ws(), date(), onSave);
    await pickNight();
    return v;
  };
  it('not hidden, or not known: no sheet and no card', async () => {
    const v = await changed();
    await waitFor(() => expect(v.onSave).toHaveBeenCalled());
    await quiet();
    expect(screen.queryByTestId('old-flyer')).toBeNull();
    expect(screen.queryByTestId('flyer-hidden-card')).toBeNull();
    cleanup();
    flyer = () => ({ data: null, error: { message: 'x' } });
    night();
    await quiet();
    expect(screen.queryByTestId('flyer-hidden-card')).toBeNull();
  });
  it('the date read shows no flyer because it is hidden: the card still comes', async () => {
    hide();
    net.detail.mockImplementation(async () => detail({ coverImageUrl: null }));
    night(ws({}, { default_cover_image_url: null }));
    expect(await screen.findByTestId('flyer-hidden-card')).toBeTruthy();
  });
  it('This flyer is right: told to the server once, the sheet goes', async () => {
    hide();
    await changed();
    const b = await screen.findByTestId('old-flyer-right');
    expect(screen.getByTestId('old-flyer').textContent).toContain('when this date was at Club Uno');
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(screen.queryByTestId('old-flyer')).toBeNull());
    expect(calls('event_flyer_is_right_v1')).toEqual([{ p_occurrence_id: 'o1' }]);
  });
  it('Not now: the card on the date keeps both answers; a refused "right" says so', async () => {
    hide();
    await changed();
    fireEvent.click(await screen.findByTestId('old-flyer-keep'));
    right = () => ok({ ok: false, code: 'no_flyer' });
    fireEvent.click(await screen.findByTestId('flyer-hidden-right'));
    expect((await screen.findByTestId('nb-problem')).textContent).toContain('still hidden');
  });
  it('Add new flyer: the first picture becomes the night flyer; a failed upload comes back to the sheet and says so', async () => {
    hide();
    const v = await changed();
    fireEvent.click(await screen.findByTestId('old-flyer-add'));
    const add = async () => {
      fireEvent.click(await screen.findByTestId('fl-add-tile'));
      fireEvent.change(screen.getByTestId('gallery-file'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    };
    net.upload.mockRejectedValueOnce(new Error('offline'));
    await add();
    expect((await screen.findByTestId('old-flyer-failed')).textContent).toContain('Your venue change is saved.');
    expect(v.onSave).toHaveBeenCalledTimes(1); // the venue only
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    fireEvent.click(screen.getByTestId('old-flyer-add'));
    await add();
    await waitFor(() => expect(v.onSave).toHaveBeenCalledTimes(2));
    expect((v.onSave.mock.calls[1] as unknown as Saved)[0]).toMatchObject([{ target: 'occurrence', command: { payload: { cover_image_url: 'https://x.test/new.jpg' } } }]);
  });
  it.each([['one night', true], ['every week', false]])('%s: a failed upload, then "Not now": the next opening shows the flyer and a photo is added beside it', async (_n, one) => {
    hide();
    count = () => ok(people({ holders: 0 }));
    const onSave = saver();
    if (one) { night(ws(), date(), onSave); await pickNight(); } else { every(ws(), onSave); await pickEvery(); }
    const add = async () => {
      fireEvent.click(await screen.findByTestId('fl-add-tile'));
      fireEvent.change(screen.getByTestId('gallery-file'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    };
    fireEvent.click(await screen.findByTestId('old-flyer-add'));
    net.upload.mockRejectedValueOnce(new Error('offline'));
    await add();
    await screen.findByTestId('old-flyer-failed');
    fireEvent.click(screen.getByTestId('old-flyer-keep'));
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    fireEvent.click(await screen.findByTestId('nb-chip-flyer'));
    await add();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    const sent = (onSave.mock.calls[1] as unknown as Saved)[0][0].command?.payload as Reply;
    expect(sent).not.toHaveProperty(one ? 'cover_image_url' : 'default_cover_image_url');
    expect(sent[one ? 'gallery' : 'default_gallery']).toEqual(['https://x.test/new.jpg']);
  });
  it('a refused venue save: no flyer question', async () => {
    hide();
    await changed(saver({ ok: false, error: 'no' }));
    await quiet();
    expect(screen.queryByTestId('old-flyer')).toBeNull();
  });
});

describe('a flyer picked on one night', () => {
  const add = async () => {
    await waitFor(() => expect((screen.getByTestId('nb-chip-flyer') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('nb-chip-flyer'));
    fireEvent.click(await screen.findByTestId('fl-add-tile'));
    fireEvent.change(screen.getByTestId('gallery-file'), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
  };
  it.each([['recurring', ['occurrence']], ['one_off', ['occurrence', 'series']]])('%s with no usual flyer writes %j', async (format, targets) => {
    net.detail.mockImplementation(async () => detail({ coverImageUrl: null }));
    net.upload.mockResolvedValue('https://x.test/new.jpg');
    const { onSave } = night(ws({}, { format, default_cover_image_url: null }));
    await add();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as Saved)[0].map((s) => s.target)).toEqual(targets);
  });
});

describe('the one-form screens (Edit night, Details)', () => {
  const plan = [{ kind: 'series.upsert', payload: { name: 'Thursdays', default_venue_id: 'v2' } }] as never;
  const form = (req: Reply) => {
    const send = vi.fn(async () => ({ ok: true as const, done: { reply: { appliedDates: [], keptDates: [], newVersion: 8 }, scope: 'all_dates' as const, day: null, keptLine: '' } }));
    const got = vi.fn();
    const two = ws({ dates: [date(), date({ id: 'o2', occurrence_date: '2026-12-03', version: 5, override_keys: ['venue_id'] })] });
    const Form = () => {
      const v = useFormVenue({ ws: two, venueId: 'v2', changed: true, coverChanged: false, plan, version: 7, every: true });
      return <>{v.node}<button type="button" data-testid="go" onClick={() => { void v.scopedSend(send)(req as never, null, []).then(got); }}>go</button></>;
    };
    wrap(<Form />);
    fireEvent.click(screen.getByTestId('go'));
    return { send, got };
  };
  it('just one date: that date is checked, then the scoped save goes', async () => {
    const { send } = form({ scope: 'this_date', seriesId: 's1', occurrenceId: 'o1', changes: { venue_id: 'v2', city_id: null }, expectedVersion: 3 });
    fireEvent.click(await screen.findByTestId('venue-confirm-yes'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(calls('organiser_venue_change_check_v1')).toEqual([{ p_occurrence_id: 'o1', p_venue_id: 'v2' }]);
  });
  it('a change with no venue in it: not asked', async () => {
    const { send } = form({ scope: 'all_dates', seriesId: 's1', changes: { description: 'x' }, expectedVersion: 7 });
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(calls('organiser_venue_change_check_v1')).toEqual([]);
  });
  it('all dates with the box ticked: the event and the own-venue date in one batch, no scoped save', async () => {
    count = () => ok(people({ own_venue_dates: 1 }));
    const { send, got } = form({ scope: 'all_dates', seriesId: 's1', changes: { venue_id: 'v2', city_id: null }, expectedVersion: 7 });
    fireEvent.click(await screen.findByRole('checkbox'));
    net.rpc.mockImplementation((fn: string, a: Reply) => Promise.resolve(ok(fn === 'event_command_batch_p5' ? { ok: true, results: (a.p_items as unknown[]).map(() => ({ ok: true, new_version: 8 })) } : null)));
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    await waitFor(() => expect(got).toHaveBeenCalledTimes(1));
    expect(got.mock.calls[0][0]).toMatchObject({ ok: true, done: { reply: { newVersion: 8 } } });
    const items = calls('event_command_batch_p5')[0].p_items as { envelope: Reply }[];
    expect(items.map((x) => [x.envelope.target_id, x.envelope.expected_version])).toEqual([['s1', 7], ['o2', 5]]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('the date sheet (All dates)', () => {
  const open = async () => {
    const onDone = vi.fn();
    wrap(<DateSheets ws={ws()} today="2026-11-22" open={{ kind: 'date', id: 'o1' }} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(await screen.findByTestId('p3-date-act-details'));
    fireEvent.click(await screen.findByTestId('p3-own-where-edit'));
    fireEvent.click(await screen.findByTestId('pick-v2'));
    return onDone;
  };
  it('asks first, then saves once, then asks about the old flyer before it closes', async () => {
    flyer = () => ok(people({ flyer_hidden: true }));
    const onDone = await open();
    await screen.findByTestId('venue-confirm-people');
    expect(calls('occurrence_command_p5')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('venue-confirm-yes'));
    fireEvent.click(await screen.findByTestId('old-flyer-keep'));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(calls('occurrence_command_p5')).toHaveLength(1);
  });
  it('Add new flyer: the date is read again and its photo step opens', async () => {
    flyer = () => ok(people({ flyer_hidden: true }));
    const onDone = await open();
    fireEvent.click(await screen.findByTestId('venue-confirm-yes'));
    const add = await screen.findByTestId('old-flyer-add');
    const reads = net.detail.mock.calls.length;
    fireEvent.click(add);
    await waitFor(() => expect(document.querySelector('input[type="file"]')).toBeTruthy());
    expect(net.detail.mock.calls.length).toBeGreaterThan(reads);
    expect(onDone).not.toHaveBeenCalled();
  });
  it('a failed check saves nothing', async () => {
    count = () => ({ data: null, error: { message: 'x' } });
    const onDone = await open();
    await screen.findByTestId('venue-confirm-failed');
    expect(calls('occurrence_command_p5')).toHaveLength(0);
    expect(onDone).not.toHaveBeenCalled();
  });
});

/** Each writer on the editor's real save (useSaveNow): what the server is sent, the toast's Undo included. */
describe('acknowledge_people on the wire', () => {
  type Env = { idempotency_key: string; command: { kind: string; payload: Reply; acknowledge_people?: true } };
  const WRITES = ['series_command_p5', 'occurrence_command_p5', 'event_command_batch_p5'];
  const envs = (): Env[] => net.rpc.mock.calls.filter((c) => WRITES.includes(c[0] as string))
    .flatMap((c) => (c[0] === 'event_command_batch_p5' ? (c[1].p_items as { envelope: Env }[]).map((x) => x.envelope) : [c[1].p_envelope as Env]));
  let write: (fn: string, a: Reply) => unknown;
  beforeEach(() => {
    write = (fn, a) => ok(fn === 'event_command_batch_p5' ? { ok: true, results: (a.p_items as unknown[]).map(() => ({ ok: true, new_version: 8 })) } : { ok: true, new_version: 8 });
    const rest = net.rpc.getMockImplementation()!;
    net.rpc.mockImplementation((fn: string, a: Reply) => (WRITES.includes(fn) ? Promise.resolve().then(() => write(fn, a)) : rest(fn, a)));
  });
  const Live = ({ page, w, d }: { page: 'night' | 'every'; w: EventWorkspace; d: WorkspaceDate }) => {
    const { saveNow, toast } = useSaveNow('s1', 7);
    return (
      <>
        {page === 'every' ? <EveryBody ws={w} day="Thursday" saveNow={saveNow} />
          : <NightBody ws={w} date={d} onSave={saveNow} onBack={(step, before, label) => saveNow([step], [before], label)} onCancelNight={vi.fn()} onBringBack={vi.fn()} />}
        {toast?.onUndo && <button type="button" data-testid="undo" onClick={toast.onUndo}>undo</button>}
      </>
    );
  };
  /** As production stores it: a date's own venue comes with its city, whose old value the page never read, so no Undo. */
  const own = (keys = ['venue_id', 'city_id']) => date({ has_override: true, override_keys: keys });
  const live = (page: 'night' | 'every', w = ws(), d = date()) => wrap(<Live page={page} w={w} d={d} />);
  const ownVenue = () => net.detail.mockImplementation(async () => detail({ venueId: 'v2', venueOverride: 'v2' }));
  const sheet = async () => {
    wrap(<DateSheets ws={ws()} today="2026-11-22" open={{ kind: 'date', id: 'o1' }} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('p3-date-act-details'));
  };
  const WRITERS: [string, () => Promise<unknown>, boolean][] = [
    ['every week', async () => { live('every'); await pickEvery(); }, true],
    ['a one-off event', async () => { live('every', ws({}, { format: 'one_off', recurrence_rule: null })); await pickEvery(); }, true],
    ['one night', async () => { live('night'); await pickNight(); }, true],
    ['one night, back to the usual venue', async () => { ownVenue(); live('night', ws(), own()); await openNight(); fireEvent.click(await screen.findByTestId('pick-usual')); }, false],
    ['one night, back to the usual venue, no city of its own', async () => { ownVenue(); live('night', ws(), own(['venue_id'])); await openNight(); fireEvent.click(await screen.findByTestId('pick-usual')); }, true],
    ['undo the changes to this date', async () => { ownVenue(); live('night', ws(), own()); fireEvent.click(await screen.findByTestId('nc-link')); fireEvent.click(await screen.findByTestId('nc-undo')); }, false],
    ['the date sheet', async () => { await sheet(); fireEvent.click(await screen.findByTestId('p3-own-where-edit')); fireEvent.click(await screen.findByTestId('pick-v2')); }, false],
    ['the date sheet, back to usual', async () => { ownVenue(); await sheet(); fireEvent.click(await screen.findByTestId('p3-own-where-usual')); }, false],
  ];
  it.each(WRITERS)('%s: the sheet, then the flag beside the payload (Undo too)', async (_n, start, hasUndo) => {
    await start();
    await screen.findByTestId('venue-confirm-people');
    expect(envs()).toEqual([]);
    expect((screen.getByTestId('venue-confirm').textContent ?? '').includes('Undo before then')).toBe(hasUndo);
    fireEvent.click(screen.getByTestId('venue-confirm-yes'));
    await waitFor(() => expect(envs()).toHaveLength(1));
    if (hasUndo) { fireEvent.click(await screen.findByTestId('undo')); await waitFor(() => expect(envs()).toHaveLength(2)); }
    for (const { command } of envs()) {
      expect(command.acknowledge_people).toBe(true);
      expect(command.payload).not.toHaveProperty('acknowledge_people');
    }
  });
  it.each(WRITERS)('%s: Keep sends nothing', async (_n, start) => {
    await start();
    fireEvent.click(await screen.findByTestId('venue-confirm-keep'));
    await waitFor(() => expect(screen.queryByTestId('venue-confirm')).toBeNull());
    await quiet();
    expect(envs()).toEqual([]);
  });
  it.each(WRITERS)('%s: a failed check sends nothing, and Try again counts again', async (_n, start) => {
    count = () => ({ data: null, error: { message: 'x' } });
    await start();
    const again = await screen.findByTestId('venue-confirm-retry');
    expect(envs()).toEqual([]);
    count = () => ok(people());
    fireEvent.click(again);
    await screen.findByTestId('venue-confirm-people');
    expect(envs()).toEqual([]);
  });
  it('the event with its own-venue dates: every command in the batch carries it, and so does Undo', async () => {
    count = () => ok(people({ own_venue_dates: 1 }));
    net.detail.mockImplementation(async () => detail({ venueOverride: 'v3' }));
    live('every', ws({ dates: [date(), date({ id: 'o2', occurrence_date: '2026-12-03', version: 5, override_keys: ['venue_id'] })] }));
    await pickEvery();
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByTestId('every-venue-yes'));
    fireEvent.click(await screen.findByTestId('undo'));
    await waitFor(() => expect(envs()).toHaveLength(4));
    expect(envs().map((e) => e.command.acknowledge_people)).toEqual([true, true, true, true]);
  });
  it('a refused save (signed out) says so on the open finder; the same save again carries the same key', async () => {
    write = () => ({ data: null, error: { message: 'TypeError: Failed to fetch' } });
    live('night');
    await pickNight();
    fireEvent.click(await screen.findByTestId('venue-confirm-yes'));
    await waitFor(() => expect(screen.getByTestId('finder-error').textContent).not.toBe(''));
    fireEvent.click(screen.getByTestId('pick-v2'));
    fireEvent.click(await screen.findByTestId('venue-confirm-yes'));
    await waitFor(() => expect(envs()).toHaveLength(2));
    expect(envs()[1]).toEqual(envs()[0]);
  });
  it('a save with no venue in it carries no flag and asks nothing', async () => {
    let save: ReturnType<typeof useSaveNow>['saveNow'] | undefined;
    const Plain = () => { save = useSaveNow('s1', 7).saveNow; return null; };
    wrap(<Plain />);
    await act(async () => { await save!([{ part: 'x', target: 'series', id: 's1', version: 7, command: { kind: 'series.upsert', payload: { name: 'n' } }, order: 1 }]); });
    expect(envs()[0].command).toEqual({ kind: 'series.upsert', payload: { name: 'n' } });
  });
});
