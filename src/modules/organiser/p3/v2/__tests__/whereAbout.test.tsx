// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const net = vi.hoisted(() => ({ detail: vi.fn(), pending: false }));
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id],
  fetchDateDetail: (id: string) => net.detail(id),
  fetchCancellationReasons: async () => [],
  occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchOccurrenceProgramme: () => new Promise(() => undefined),
}));
vi.mock('../../tickets/data', () => ({ useSeriesTypes: () => ({ data: [] }) }));
const flag = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? flag.on : t[k as string]) }) };
});
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: async () => ({ ok: true, value: [], reason: '' }) }));
const venues = [
  { id: 'v1', name: 'Club Uno', neighbourhood: 'Soho', city_name: 'London' },
  { id: 'v2', name: 'Salsa Hall', neighbourhood: null, city_name: 'Leeds' },
];
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => (net.pending ? { data: undefined, isPending: true } : { data: venues, isPending: false }) }));
vi.mock('../../../dates/venueOverride', () => ({
  venueOverridePatch: async (id: string | null) => (id ? { venue_id: id, city_id: `c-${id}` } : { venue_id: null, city_id: null }),
}));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { MemoryRouter } from 'react-router-dom';
import { NightBody } from '../NightBody';
import { WhereSheet, savedLabel } from '../WhereSheet';
import { AboutSheet, aboutToSave } from '../AboutSheet';
import { NIGHT_ABOUT_MAX } from '../editorModel';

const date = (over: Partial<WorkspaceDate> = {}) => ({ id: 'o1', occurrence_date: '2026-11-26', version: 3, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...over }) as WorkspaceDate;
const detail = (extra: Record<string, unknown> = {}) => ({ start: '19:30', end: '23:00', venueId: 'v1', venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, passesOverride: null, coverImageUrl: null, ticketUrl: null, ...extra });
const ws = (desc: string | null = 'Usual text') => ({ series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', default_venue_id: 'v1', default_description: desc, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: '19:30', passes: null }, dates: [] }) as unknown as EventWorkspace;

const card = (d = date(), w = ws()) => {
  const onSave = vi.fn(async () => ({ ok: true, error: null }));
  const onBack = vi.fn();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><NightBody ws={w} date={d} onSave={onSave} onBack={onBack} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
  return { onSave, onBack };
};
beforeEach(() => { net.detail.mockReset().mockResolvedValue(detail()); });
afterEach(cleanup);
type Call = [{ target: string; id: string; version: number; part: string; order: number; command: { kind: string; payload: Record<string, unknown> } }[], Record<string, unknown>[], string];

/** The Venue chip on the night page opens VenueFind (flag organiserMatchEventPage). */
const loaded = async () => { await waitFor(() => expect(net.detail).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 0)); };
const openVenue = async () => { await loaded(); fireEvent.click(screen.getByTestId('nb-chip-venue')); };
const findByName = async (text: string) => {
  fireEvent.click(screen.getByTestId('vf-how-name'));
  fireEvent.change(screen.getByTestId('vf-input'), { target: { value: text } });
  fireEvent.click(screen.getByTestId('vf-go'));
  return screen.findAllByTestId('vf-row');
};

describe('Venue sheet on the night page', () => {
  beforeEach(() => { flag.on = true; });
  afterEach(() => { flag.on = false; });
  it('opens from the Venue chip, shows the current one as Now, and finds by name', async () => {
    card();
    await openVenue();
    expect(screen.getByTestId('vf-now').textContent).toBe('Now: Club Uno, Soho');
    const rows = await findByName('salsa');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Salsa Hall');
  });
  it('picking another venue saves one night override with city, Undo state and the night toast', async () => {
    const { onSave } = card();
    await openVenue();
    fireEvent.click((await findByName('salsa'))[0]);
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps, before, label] = onSave.mock.calls[0] as unknown as Call;
    expect(steps[0]).toMatchObject({ target: 'occurrence', id: 'o1', version: 3, order: 1, part: 'Venue', command: { kind: 'occurrence.set_override', payload: { venue_id: 'v2', city_id: 'c-v2' } } });
    expect(before[0]).toEqual({ venue_id: null, city_id: null });
    expect(label).toBe('Saved for Thursday 26 November only');
    await waitFor(() => expect(screen.queryByTestId('venue-find')).toBeNull());
  });
  it('picking the venue already shown closes without a save', async () => {
    const { onSave } = card();
    await openVenue();
    fireEvent.click((await findByName('club'))[0]);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByTestId('venue-find')).toBeNull();
  });
  it('Back to the usual venue only when changed; runs back and closes', async () => {
    const { onBack } = card(date({ override_keys: ['venue_id', 'city_id'] }));
    await openVenue();
    fireEvent.click(screen.getByTestId('where-back'));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('venue-find')).toBeNull();
    cleanup();
    card();
    await openVenue();
    expect(screen.queryByTestId('where-back')).toBeNull();
  });
});

describe('Where sheet', () => {
  it('filters as you type, current shows Now', () => {
    render(<WhereSheet current="v1" mode="night" dateWords="Thursday 26 November" onSave={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getAllByTestId('where-row')).toHaveLength(2);
    expect(screen.getAllByTestId('where-row')[0].textContent).toContain('Now');
    expect(screen.getAllByTestId('where-row')[1].textContent).not.toContain('Now');
    fireEvent.change(screen.getByLabelText('Search for a venue'), { target: { value: 'LEEDS' } });
    expect(screen.getAllByTestId('where-row')).toHaveLength(1);
    expect(screen.getByTestId('where-row').textContent).toContain('Salsa Hall');
  });
  it('no Use "..." row for an unknown name', () => {
    render(<WhereSheet current="v1" mode="night" dateWords="Thursday 26 November" onSave={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Search for a venue'), { target: { value: 'Nowhere Bar' } });
    expect(screen.queryByText(/^Use /)).toBeNull();
    expect(screen.queryAllByTestId('where-row')).toHaveLength(0);
  });
  it('venue placeholder: disabled "Adding venues: coming soon" row, no write, not a where-row', () => {
    const onSave = vi.fn();
    render(<WhereSheet current="v1" mode="night" dateWords="Thursday 26 November" onSave={onSave} onClose={vi.fn()} />);
    const soon = screen.getByTestId('where-add-soon') as HTMLButtonElement;
    expect(soon.disabled).toBe(true);
    expect(soon.textContent).toBe('Adding venues: coming soon');
    fireEvent.click(soon);
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('where-row')).toHaveLength(2);
  });
  it('unknown name: no where-row, placeholder still there', () => {
    render(<WhereSheet current="v1" mode="night" dateWords="Thursday 26 November" onSave={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Search for a venue'), { target: { value: 'Nowhere Bar' } });
    expect(screen.queryAllByTestId('where-row')).toHaveLength(0);
    expect(screen.getByTestId('where-add-soon')).toBeTruthy();
  });
  it('loading venues: no placeholder, loading ends with the ellipsis', () => {
    net.pending = true;
    try {
      render(<WhereSheet current="v1" mode="night" dateWords="Thursday 26 November" onSave={vi.fn()} onClose={vi.fn()} />);
      expect(screen.queryByTestId('where-add-soon')).toBeNull();
      expect(screen.getByText('Loading venues\u2026')).toBeTruthy();
    } finally { net.pending = false; }
  });
  it('usual mode: no back link, picks call onSave with the id', () => {
    const onSave = vi.fn();
    render(<WhereSheet current="v1" mode="usual" dateWords="Thursday 26 November" changed onSave={onSave} onBack={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId('where-back')).toBeNull();
    fireEvent.click(screen.getByText('Salsa Hall'));
    expect(onSave).toHaveBeenCalledWith('v2');
  });
});

describe('Description sheet', () => {
  beforeEach(() => { flag.on = true; });
  afterEach(() => { flag.on = false; });
  const open = async (d = date(), w = ws()) => {
    const r = card(d, w);
    await loaded();
    fireEvent.click(screen.getByTestId('nb-chip-about'));
    return r;
  };
  it('night label has the date; text box prefilled', async () => {
    await open();
    expect(screen.getByLabelText('What dancers read on Thursday 26 November only')).toBeTruthy();
    expect((screen.getByPlaceholderText('What happens, who it is for') as HTMLTextAreaElement).value).toBe('Usual text');
  });
  it('unchanged Done closes without a save', async () => {
    const { onSave } = await open();
    fireEvent.click(screen.getByTestId('about-publish'));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('changed text saves description with Undo state and toast', async () => {
    net.detail.mockResolvedValue(detail({ descriptionOverride: 'Old night text' }));
    const { onSave } = await open(date({ override_keys: ['description'] }), ws());
    fireEvent.change(screen.getByPlaceholderText('What happens, who it is for'), { target: { value: 'New words' } });
    fireEvent.click(screen.getByTestId('about-publish'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps, before, label] = onSave.mock.calls[0] as unknown as Call;
    expect(steps[0]).toMatchObject({ target: 'occurrence', part: 'About this night', command: { kind: 'occurrence.set_override', payload: { description: 'New words' } } });
    expect(before[0]).toEqual({ description: 'Old night text' });
    expect(label).toBe('Saved for Thursday 26 November only');
  });
  it('text equal to the usual description clears the night key', async () => {
    net.detail.mockResolvedValue(detail({ descriptionOverride: 'Night text' }));
    const { onSave } = await open(date({ override_keys: ['description'] }), ws());
    fireEvent.change(screen.getByPlaceholderText('What happens, who it is for'), { target: { value: 'Usual text' } });
    fireEvent.click(screen.getByTestId('about-publish'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as Call)[0][0].command.payload).toEqual({ description: null });
  });
  it('over the limit is blocked with a short message', async () => {
    const { onSave } = await open();
    fireEvent.change(screen.getByPlaceholderText('What happens, who it is for'), { target: { value: 'x'.repeat(NIGHT_ABOUT_MAX + 1) } });
    fireEvent.click(screen.getByTestId('about-publish'));
    expect(screen.getByTestId('about-problem').textContent).toBe(`Keep it under ${NIGHT_ABOUT_MAX} characters.`);
    expect(onSave).not.toHaveBeenCalled();
  });
  it('Back to the usual description only when changed', async () => {
    const { onBack } = await open(date({ override_keys: ['description'] }));
    fireEvent.click(screen.getByTestId('about-back'));
    await waitFor(() => expect(onBack).toHaveBeenCalledTimes(1));
    cleanup();
    await open();
    expect(screen.queryByTestId('about-back')).toBeNull();
  });
  it('usual and one-off modes: plain label, onSave gets the value', () => {
    flag.on = false;
    const onSave = vi.fn();
    render(<AboutSheet current="" usual="U" mode="usual" dateWords="Thursday 26 November" changed onSave={onSave} onBack={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText('What dancers read')).toBeTruthy();
    expect(screen.queryByTestId('about-back')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('What happens, who it is for'), { target: { value: 'Every week' } });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onSave).toHaveBeenCalledWith('Every week');
    cleanup();
    render(<AboutSheet current="" mode="oneOff" dateWords="Thursday 26 November" onSave={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText('What dancers read')).toBeTruthy();
  });
  it('aboutToSave rules', () => {
    expect(aboutToSave('a', 'a', 'u')).toBeUndefined();
    expect(aboutToSave('u', 'a', 'u')).toBeNull();
    expect(aboutToSave('b', 'a', 'u')).toBe('b');
  });
});

describe('toast strings', () => {
  it('per mode', () => {
    expect(savedLabel('night', 'Thursday 26 November')).toBe('Saved for Thursday 26 November only');
    expect(savedLabel('usual', 'Thursday 26 November')).toBe('Saved for every Thursday');
    expect(savedLabel('oneOff', 'Thursday 26 November')).toBe('Saved');
  });
});
